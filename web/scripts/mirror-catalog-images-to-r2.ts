import { execFile } from "node:child_process";
import { mkdir, unlink, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { promisify } from "node:util";
import { neon } from "@neondatabase/serverless";
import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/neon-http";
import { catalogProducts } from "../src/db/schema";
import { PRODUCT_IMAGE_URLS } from "../src/db/seed-marketplace";

const execFileAsync = promisify(execFile);

const BUCKET_NAME = "unime-marketplace-media";
const R2_PUBLIC_BASE = (
  process.env.NEXT_PUBLIC_R2_MEDIA_URL ||
  "https://pub-d721dd5f63f3403c8489a5c76af8d50e.r2.dev"
).replace(/\/+$/, "");

const MIME_TO_EXT: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/jpg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/avif": "avif",
  "image/gif": "gif",
};

function resolveMimeAndExt(contentTypeHeader: string | null, url: string) {
  const cleanMime = (contentTypeHeader || "").split(";")[0].trim().toLowerCase();
  if (MIME_TO_EXT[cleanMime]) {
    return {
      mime: cleanMime === "image/jpg" ? "image/jpeg" : cleanMime,
      ext: MIME_TO_EXT[cleanMime],
    };
  }
  const lowerUrl = url.split("?")[0].toLowerCase();
  if (lowerUrl.endsWith(".png")) return { mime: "image/png", ext: "png" };
  if (lowerUrl.endsWith(".webp")) return { mime: "image/webp", ext: "webp" };
  if (lowerUrl.endsWith(".avif")) return { mime: "image/avif", ext: "avif" };
  if (lowerUrl.endsWith(".gif")) return { mime: "image/gif", ext: "gif" };
  return { mime: "image/jpeg", ext: "jpg" };
}

async function fetchImageBytes(
  url: string
): Promise<{ bytes: Buffer; mime: string; ext: string }> {
  let referer = "";
  try {
    referer = `${new URL(url).origin}/`;
  } catch {
    referer = "";
  }

  const attempts: Array<{ headers: Record<string, string> }> = [
    {
      headers: {
        "User-Agent":
          "UniMeStudentPlatform/1.0 (https://uni-me.aw1.workers.dev; contact@uni-me.aw1.workers.dev)",
        Accept: "image/avif,image/webp,image/apng,image/*,*/*;q=0.8",
      },
    },
    {
      headers: {
        "User-Agent":
          "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
        Accept: "image/avif,image/webp,image/apng,image/*,*/*;q=0.8",
        ...(referer ? { Referer: referer } : {}),
      },
    },
  ];

  const candidateUrls = url.startsWith("http://")
    ? [url, url.replace(/^http:\/\//i, "https://")]
    : [url];

  let lastErr = "Unknown fetch error";
  for (const targetUrl of candidateUrls) {
    for (const attempt of attempts) {
      try {
        const res = await fetch(targetUrl, {
          headers: attempt.headers,
          redirect: "follow",
        });
        if (!res.ok) {
          lastErr = `HTTP ${res.status}`;
          continue;
        }
        const bytes = Buffer.from(await res.arrayBuffer());
        if (bytes.length < 512) {
          lastErr = `Response too small (${bytes.length} bytes)`;
          continue;
        }
        const { mime, ext } = resolveMimeAndExt(
          res.headers.get("content-type"),
          targetUrl
        );
        return { bytes, mime, ext };
      } catch (err) {
        lastErr = err instanceof Error ? err.message : String(err);
      }
      await new Promise((r) => setTimeout(r, 350));
    }
  }
  throw new Error(lastErr);
}

async function uploadToR2(
  objectKey: string,
  filePath: string,
  contentType: string
) {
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
        await new Promise((r) => setTimeout(r, 800 * attempt));
      }
    }
  }
  throw lastErr;
}

async function main() {
  const fromSeed = process.argv.includes("--from-seed");
  const slugsArg = process.argv.find((a) => a.startsWith("--slugs="));
  const slugFilter = slugsArg
    ? new Set(slugsArg.slice("--slugs=".length).split(",").map((s) => s.trim()).filter(Boolean))
    : null;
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

  const tmpDir = path.join(os.tmpdir(), "unime-r2-mirror");
  await mkdir(tmpDir, { recursive: true });

  const filteredRows = slugFilter ? rows.filter((r) => slugFilter.has(r.slug)) : rows;
  const todo = fromSeed
    ? filteredRows
        .filter((r) => Boolean(PRODUCT_IMAGE_URLS[r.slug]))
        .map((r) => ({ id: r.id, slug: r.slug, sourceUrl: PRODUCT_IMAGE_URLS[r.slug]! }))
    : filteredRows
        .filter((r) => r.imageUrl && !r.imageUrl.startsWith(R2_PUBLIC_BASE))
        .map((r) => ({ id: r.id, slug: r.slug, sourceUrl: r.imageUrl! }));

  console.log(
    `Found ${rows.length} products total; ${todo.length} image URLs to mirror to R2${fromSeed ? " (--from-seed)" : ""}.`
  );

  let okCount = 0;
  let failCount = 0;
  const failures: Array<{ slug: string; url: string; error: string }> = [];

  const concurrency = slugFilter ? 2 : 4;
  let cursor = 0;

  async function worker() {
    while (cursor < todo.length) {
      const idx = cursor++;
      const row = todo[idx];
      if (!row?.sourceUrl) continue;

      const tmpFile = path.join(tmpDir, `${row.slug}-${Date.now()}-${idx}`);
      try {
        const { bytes, mime, ext } = await fetchImageBytes(row.sourceUrl);
        await writeFile(tmpFile, bytes);
        const objectKey = `catalog/${row.slug}.${ext}`;
        await uploadToR2(objectKey, tmpFile, mime);
        const r2Url = `${R2_PUBLIC_BASE}/${objectKey}?v=${versionTag}`;
        await db
          .update(catalogProducts)
          .set({ imageUrl: r2Url, updatedAt: new Date() })
          .where(eq(catalogProducts.id, row.id));
        okCount += 1;
        console.log(
          `[${okCount + failCount}/${todo.length}] OK ${row.slug} -> ${objectKey} (${Math.round(
            bytes.length / 1024
          )} KB)`
        );
      } catch (err) {
        failCount += 1;
        const msg = err instanceof Error ? err.message : String(err);
        failures.push({ slug: row.slug, url: row.sourceUrl, error: msg });
        console.warn(
          `[${okCount + failCount}/${todo.length}] FAIL ${row.slug}: ${msg}`
        );
      } finally {
        await unlink(tmpFile).catch(() => {});
      }
    }
  }

  await Promise.all(Array.from({ length: concurrency }, () => worker()));

  console.log(
    `\nMirror complete: ${okCount} uploaded to R2, ${failCount} failed.`
  );
  if (failures.length > 0) {
    console.log("Failures:", JSON.stringify(failures, null, 2));
  }
}

main().catch((err) => {
  console.error("Mirror script failed:", err);
  process.exit(1);
});
