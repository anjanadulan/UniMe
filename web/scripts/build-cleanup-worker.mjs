import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { build } from "esbuild";

const webRoot = process.cwd();
const outRoot = path.join(
  webRoot,
  "workers",
  "cleanup-verification-uploads",
  ".cloudflare",
  "output",
  "v1"
);
const workerDir = path.join(outRoot, "workers", "default");
const bundleDir = path.join(workerDir, "bundle");

await mkdir(bundleDir, { recursive: true });

await build({
  entryPoints: [path.join(webRoot, "scripts", "cleanup-verification-uploads.ts")],
  bundle: true,
  format: "esm",
  platform: "node",
  conditions: ["workerd"],
  external: ["cloudflare:workers"],
  tsconfig: path.join(webRoot, "tsconfig.json"),
  outfile: path.join(bundleDir, "index.mjs"),
});

await writeFile(
  path.join(outRoot, "config.json"),
  JSON.stringify(
    {
      buildContext: {
        isPreview: false,
        mode: "production",
      },
    },
    null,
    2
  )
);

await writeFile(
  path.join(workerDir, "worker.config.json"),
  JSON.stringify(
    {
      name: "uni-me-cleanup-uploads",
      compatibilityDate: "2026-12-04",
      compatibilityFlags: ["nodejs_compat"],
      triggers: [{ type: "scheduled", schedule: "*/5 * * * *" }],
      observability: { enabled: true },
      env: {
        DATABASE_URL: { type: "secret" },
        ID_PROOFS: { type: "r2", name: "unime-id-proofs" },
      },
      manifest: {
        type: "partial",
        mainModule: "index.mjs",
        modules: {},
      },
    },
    null,
    2
  )
);

console.log("Built cleanup Worker output at", outRoot);
