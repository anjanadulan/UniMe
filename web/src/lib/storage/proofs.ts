import { env } from "cloudflare:workers";
import { ID_PHOTO_TYPES, MAX_ID_BYTES } from "@/lib/verification/proof-file";

type ProofEnv = {
  ID_PROOFS?: R2Bucket;
};

function getProofBucket(): R2Bucket | null {
  return (env as unknown as ProofEnv).ID_PROOFS ?? null;
}

export function isProofStorageConfigured(): boolean {
  return getProofBucket() !== null;
}

export async function putPrivateProof(
  objectKey: string,
  body: ArrayBuffer | ReadableStream | Blob,
  contentType: string
): Promise<void> {
  const bucket = getProofBucket();
  if (!bucket) {
    throw new Error("Private R2 proof storage (ID_PROOFS) is not configured.");
  }
  const payload = body instanceof Blob ? await body.arrayBuffer() : body;
  const stored = await bucket.put(objectKey, payload, {
    httpMetadata: { contentType },
  });
  if (!stored) throw new Error("Private proof was not stored.");
}

export async function hasPrivateProof(objectKey: string): Promise<boolean> {
  const bucket = getProofBucket();
  if (!bucket) throw new Error("Private proof storage is unavailable.");
  const object = await bucket.head(objectKey);
  return Boolean(
    object && object.size > 0 && object.size <= MAX_ID_BYTES &&
    ID_PHOTO_TYPES.has(object.httpMetadata?.contentType ?? "")
  );
}

export async function getPrivateProof(
  objectKey: string
): Promise<{ body: ReadableStream; contentType: string } | null> {
  const bucket = getProofBucket();
  if (!bucket) {
    throw new Error("Private R2 proof storage (ID_PROOFS) is not configured.");
  }
  const object = await bucket.get(objectKey);
  if (!object || !object.body) {
    return null;
  }
  return {
    body: object.body,
    contentType: object.httpMetadata?.contentType || "image/jpeg",
  };
}

export async function deletePrivateProofs(
  objectKeys: string | string[]
): Promise<void> {
  const bucket = getProofBucket();
  if (!bucket) {
    throw new Error("Private R2 proof storage (ID_PROOFS) is not configured.");
  }
  const keys = Array.isArray(objectKeys) ? objectKeys : [objectKeys];
  if (keys.length === 0) return;
  await bucket.delete(keys);
}
