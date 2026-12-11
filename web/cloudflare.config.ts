import { bindings, defineConfig, defineWorker } from "cf/config";
import { createWorkersCacheConfig } from "@vinext/cloudflare/cache/config";

const cache = await createWorkersCacheConfig();

export default defineConfig(({ mode }) => {
  // Miniflare (`npm run dev:vinext`) only populates Worker `env` / `process.env`
  // from `.env.local` / `.dev.vars` for keys declared in `worker.env`.
  // Scope this to `development` so production deploys continue inheriting
  // Cloudflare Dashboard secrets without requiring every optional secret.
  const localDevEnv =
    mode === "development"
      ? {
          DATABASE_URL: bindings.secret(),
          BETTER_AUTH_SECRET: bindings.secret(),
          BETTER_AUTH_URL: bindings.text("http://localhost:3001"),
          NEXT_PUBLIC_SITE_URL: bindings.text("http://localhost:3001"),
          GOOGLE_CLIENT_ID: bindings.secret(),
          GOOGLE_CLIENT_SECRET: bindings.secret(),
          VERIFICATION_HMAC_SECRET: bindings.secret(),
          GEMINI_API_KEY: bindings.secret(),
          BREVO_API_KEY: bindings.secret(),
          EMAIL_FROM: bindings.secret(),
          EMAIL_FROM_NAME: bindings.secret(),
        }
      : {};

  return {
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
        ...localDevEnv,
        ASSETS: bindings.assets(),
        VINEXT_KV_CACHE: bindings.kv(),
        ID_PROOFS: bindings.r2({ name: "unime-id-proofs" }),
        MARKETPLACE_MEDIA: bindings.r2({ name: "unime-marketplace-media" }),
      },
    }),
  };
});
