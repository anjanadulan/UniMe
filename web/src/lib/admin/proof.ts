import { del } from "@vercel/blob";
import { rejectAdminChange } from "./mutations";

export async function deletePrivateProof(objectKey: string | null) {
  if (!objectKey) return;
  if (!process.env.BLOB_READ_WRITE_TOKEN) rejectAdminChange("Private storage is unavailable. The record was kept.");
  try {
    await del(objectKey);
  } catch {
    rejectAdminChange("Could not delete the private ID image. Retry before removing the record.");
  }
}
