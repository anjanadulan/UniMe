import { deletePrivateProofs, isProofStorageConfigured } from "@/lib/storage/proofs";
import { rejectAdminChange } from "./mutations";

export async function deletePrivateProof(objectKey: string | null) {
  if (!objectKey) return;
  if (!isProofStorageConfigured()) rejectAdminChange("Private storage is unavailable. The record was kept.");
  try {
    await deletePrivateProofs(objectKey);
  } catch {
    rejectAdminChange("Could not delete the private ID image. Retry before removing the record.");
  }
}
