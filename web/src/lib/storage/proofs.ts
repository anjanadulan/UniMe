import { env } from "cloudflare:workers";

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
  await bucket.put(objectKey, payload, {
    httpMetadata: { contentType },
  });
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
