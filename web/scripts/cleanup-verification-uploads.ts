// Scheduled Worker only: no public HTTP cleanup route.
import { cleanupProofUploads } from "../src/lib/verification/uploads";

export default {
  async scheduled() {
    const removed = await cleanupProofUploads();
    console.info("Expired private ID uploads removed:", removed);
  },
};
