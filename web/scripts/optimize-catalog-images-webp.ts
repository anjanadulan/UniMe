import { execFile } from "node:child_process";
import { mkdir, unlink, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { promisify } from "node:util";
import { neon } from "@neondatabase/serverless";
import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/neon-http";
import sharp from "sharp";
import { catalogProducts } from "../src/db/schema";

const execFileAsync = promisify(execFile);

const BUCKET_NAME = "unime-marketplace-media";
const R2_PUBLIC_BASE = (
  process.env.NEXT_PUBLIC_R2_MEDIA_URL ||
  "https://pub-d721dd5f63f3403c8489a5c76af8d50e.r2.dev"
).replace(/\/+$/, "");

async function uploadToR2(objectKey: string, filePath: string, contentType: string) {
  const isWin = process.platform === "win32";
  const cfBin = path.resolve(
    process.cwd(),
    "node_modules",
    ".bin",
    isWin ? "cf.cmd" : "cf"
  );

  const args = [
    "r2",
    "objects",
    "put",
    objectKey,
    "--bucket-name",
    BUCKET_NAME,
    "--content-type",
    contentType,
    "--file",
    filePath,
  ];

  let lastErr: unknown;
  for (let attempt = 1; attempt <= 3; attempt += 1) {
    try {
      if (isWin) {
        await execFileAsync("cmd.exe", ["/c", cfBin, ...args], {
          cwd: process.cwd(),
          maxBuffer: 4 * 1024 * 1024,
        });
      } else {
        await execFileAsync(cfBin, args, {
          cwd: process.cwd(),
          maxBuffer: 4 * 1024 * 1024,
        });
      }
      return;
    } catch (err) {
      lastErr = err;
      if (attempt < 3) {
        await new Promise((r) => setTimeout(r, 700 * attempt));
      }
    }
  }
  throw lastErr;
}

async function main() {
  const force = process.argv.includes("--force");
  const versionTag = Math.floor(Date.now() / 1000);

  const dbUrl = process.env.DATABASE_URL ?? process.env.DATABASE_URL_UNPOOLED;
  if (!dbUrl) throw new Error("Missing DATABASE_URL or DATABASE_URL_UNPOOLED.");

  const db = drizzle(neon(dbUrl));
  const rows = await db
    .select({
      id: catalogProducts.id,
      slug: catalogProducts.slug,
      imageUrl: catalogProducts.imageUrl,
    })
    .from(catalogProducts);

  const todo = rows.filter(
    (r) => r.imageUrl && (force || !r.imageUrl.includes("-960.webp"))
  );

  console.log(`Found ${rows.length} products; optimizing ${todo.length} images to 480w/960w WebP.`);

  const tmpDir = path.join(os.tmpdir(), "unime-r2-webp");
  await mkdir(tmpDir, { recursive: true });

  let okCount = 0;
  let failCount = 0;
  let totalOrigBytes = 0;
  let total480Bytes = 0;
  let total960Bytes = 0;
  const failures: Array<{ slug: string; error: string }> = [];

  const concurrency = 4;
  let cursor = 0;

  async function worker() {
    while (cursor < todo.length) {
      const idx = cursor++;
      const row = todo[idx];
      if (!row?.imageUrl) continue;

      const tmp480 = path.join(tmpDir, `${row.slug}-480-${idx}.webp`);
      const tmp960 = path.join(tmpDir, `${row.slug}-960-${idx}.webp`);
      try {
        const res = await fetch(row.imageUrl, { redirect: "follow" });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const origBytes = Buffer.from(await res.arrayBuffer());
        totalOrigBytes += origBytes.length;

        const buf480 = await sharp(origBytes)
          .rotate()
          .resize({ width: 480, withoutEnlargement: true })
          .webp({ quality: 78, effort: 4 })
          .toBuffer();

        const buf960 = await sharp(origBytes)
          .rotate()
          .resize({ width: 960, withoutEnlargement: true })
          .webp({ quality: 82, effort: 4 })
          .toBuffer();

        total480Bytes += buf480.length;
        total960Bytes += buf960.length;

        await writeFile(tmp480, buf480);
        await writeFile(tmp960, buf960);

        const key480 = `catalog/${row.slug}-480.webp`;
        const key960 = `catalog/${row.slug}-960.webp`;

        await uploadToR2(key480, tmp480, "image/webp");
        await uploadToR2(key960, tmp960, "image/webp");

        const newUrl = `${R2_PUBLIC_BASE}/${key960}?v=${versionTag}`;
        await db
          .update(catalogProducts)
          .set({ imageUrl: newUrl, updatedAt: new Date() })
          .where(eq(catalogProducts.id, row.id));

        okCount += 1;
        console.log(
          `[${okCount + failCount}/${todo.length}] OK ${row.slug}: ${Math.round(
            origBytes.length / 1024
          )}KB -> 480w:${Math.round(buf480.length / 1024)}KB / 960w:${Math.round(
            buf960.length / 1024
          )}KB`
        );
      } catch (err) {
        failCount += 1;
        const msg = err instanceof Error ? err.message : String(err);
        failures.push({ slug: row.slug, error: msg });
        console.warn(`[${okCount + failCount}/${todo.length}] FAIL ${row.slug}: ${msg}`);
      } finally {
        await unlink(tmp480).catch(() => {});
        await unlink(tmp960).catch(() => {});
      }
    }
  }

  await Promise.all(Array.from({ length: concurrency }, () => worker()));

  console.log(
    `\nOptimization complete: ${okCount} OK, ${failCount} failed. Original total: ${Math.round(
      totalOrigBytes / 1024
    )}KB -> 480w total: ${Math.round(total480Bytes / 1024)}KB, 960w total: ${Math.round(
      total960Bytes / 1024
    )}KB.`
  );
  if (failures.length > 0) {
    console.log("Failures:", JSON.stringify(failures, null, 2));
  }
}

main().catch((err) => {
  console.error("Optimize script failed:", err);
  process.exit(1);
});
