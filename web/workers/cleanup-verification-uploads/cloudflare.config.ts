import { bindings, defineConfig, defineWorker, triggers } from "cf/config";

export default defineConfig({
  worker: defineWorker({
    name: "uni-me-cleanup-uploads",
    entrypoint: "./dist/index.mjs",
    compatibilityDate: "2026-12-04",
    compatibilityFlags: ["nodejs_compat"],
    triggers: [triggers.scheduled({ schedule: "*/5 * * * *" })],
    env: {
      DATABASE_URL: bindings.secret(),
      ID_PROOFS: bindings.r2({ name: "unime-id-proofs" }),
    },
  }),
});
