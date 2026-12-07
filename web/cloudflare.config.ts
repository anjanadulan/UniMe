import { bindings, defineConfig, defineWorker } from "cf/config";
import { createWorkersCacheConfig } from "@vinext/cloudflare/cache/config";

const cache = await createWorkersCacheConfig();

export default defineConfig({
  worker: defineWorker({
    ...cache,
    name: "uni-me",
    entrypoint: "vinext/server/fetch-handler",
    compatibilityDate: "2026-12-04",
    observability: {
      enabled: true,
      traces: {
        enabled: true,
      },
    },
    assets: {
      htmlHandling: "none",
      notFoundHandling: "none",
      runWorkerFirst: ["/*", "!/_next/static/*", "!/*/_next/static/*"],
    },
    env: {
      ...cache.env,
      ASSETS: bindings.assets(),
      VINEXT_KV_CACHE: bindings.kv(),
      ID_PROOFS: bindings.r2({ name: "unime-id-proofs" }),
      MARKETPLACE_MEDIA: bindings.r2({ name: "unime-marketplace-media" }),
    },
  }),
});
