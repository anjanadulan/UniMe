export const MAX_ID_BYTES = 5 * 1024 * 1024;
export const ID_PHOTO_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);

// Do not trust just a browser-supplied filename or Content-Type.
export async function proofExtension(file: File) {
  const bytes = new Uint8Array(await file.slice(0, 12).arrayBuffer());
  const matches = (offset: number, ...signature: number[]) =>
    signature.every((byte, i) => bytes[offset + i] === byte);

  if (file.type === "image/jpeg" && matches(0, 0xff, 0xd8, 0xff)) return "jpg";
  if (file.type === "image/png" && matches(0, 137, 80, 78, 71, 13, 10, 26, 10)) return "png";
  if (file.type === "image/webp" && matches(0, 82, 73, 70, 70) && matches(8, 87, 69, 66, 80)) {
    return "webp";
  }
  return null;
}

export function isOwnedProofKey(userId: string, key: string) {
  const prefix = `student-id-proofs/${userId}/`;
  return key.startsWith(prefix) &&
    /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}\.(jpg|png|webp)$/.test(key.slice(prefix.length));
}
