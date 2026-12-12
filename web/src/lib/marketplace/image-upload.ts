const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
// The file limit is separate from the multipart boundaries and the product fields.
const MAX_FORM_BYTES = MAX_IMAGE_BYTES + 64 * 1024;

export class CatalogImageError extends Error {}

export async function readCatalogBody(
  source: Request | Response,
  limit = MAX_IMAGE_BYTES
): Promise<ArrayBuffer> {
  const tooLarge = () => new CatalogImageError("Upload too large. Choose an image of 5 MB or smaller.");
  if (Number(source.headers.get("content-length")) > limit) throw tooLarge();
  if (!source.body) throw new CatalogImageError("Missing upload body.");

  // Enforce the cap while reading, even when Content-Length is missing.
  const reader = source.body.getReader();
  const bytes = new Uint8Array(limit);
  let size = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      if (size + value.byteLength > limit) {
        await reader.cancel().catch(() => {});
        throw tooLarge();
      }
      bytes.set(value, size);
      size += value.byteLength;
    }
  } finally {
    reader.releaseLock();
  }
  return bytes.buffer.slice(0, size);
}

export async function readCatalogProductForm(request: Request): Promise<FormData> {
  const type = request.headers.get("content-type") ?? "";
  if (!/^multipart\/form-data\s*;/i.test(type)) throw new CatalogImageError("Invalid product form.");
  const body = await readCatalogBody(request, MAX_FORM_BYTES);
  const form = await new Response(body, { headers: { "content-type": type } }).formData();
  const files = form.getAll("imageFile");
  // Some multipart parsers return an empty string when no file was selected.
  if (files.length > 1 || (typeof files[0] === "string" && files[0] !== "")) {
    throw new CatalogImageError("Choose a single product image.");
  }
  return form;
}

function imageExtension(bytes: Uint8Array, mime: string): string | null {
  const matches = (offset: number, ...values: number[]) =>
    values.every((value, index) => bytes[offset + index] === value);
  switch (mime) {
    case "image/jpeg":
      return matches(0, 0xff, 0xd8, 0xff) ? "jpg" : null;
    case "image/png":
      return matches(0, 0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a) ? "png" : null;
    case "image/webp":
      // RIFF .... WEBP
      return matches(0, 0x52, 0x49, 0x46, 0x46) && matches(8, 0x57, 0x45, 0x42, 0x50) ? "webp" : null;
    case "image/avif": {
      // The AVIF brand can be the major brand or a compatible brand in the ftyp box.
      if (!matches(4, 0x66, 0x74, 0x79, 0x70)) return null;
      const boxSize = new DataView(bytes.buffer).getUint32(0);
      if (boxSize < 16 || boxSize > bytes.length) return null;
      for (let i = 8; i + 4 <= boxSize; i += 4) {
        if (i !== 12 && matches(i, 0x61, 0x76, 0x69) && (bytes[i + 3] === 0x66 || bytes[i + 3] === 0x73)) {
          return "avif";
        }
      }
      return null;
    }
    default:
      return null;
  }
}

export async function prepareCatalogImage(slug: string, body: ArrayBuffer | Blob, type: string) {
  const size = body instanceof Blob ? body.size : body.byteLength;
  if (!size || size > MAX_IMAGE_BYTES) {
    throw new CatalogImageError("Choose a nonempty image of 5 MB or smaller.");
  }

  const payload = body instanceof Blob ? await body.arrayBuffer() : body;
  const contentType = type.split(";")[0].trim().toLowerCase().replace(/^image\/jpg$/, "image/jpeg");
  const ext = imageExtension(new Uint8Array(payload), contentType);
  if (!ext) throw new CatalogImageError("Use a valid JPEG, PNG, WebP, or AVIF image.");

  // Immutable objects must have a fresh URL whenever their contents change.
  const digest = await crypto.subtle.digest("SHA-256", payload);
  const version = Array.from(new Uint8Array(digest, 0, 16), (b) => b.toString(16).padStart(2, "0")).join("");
  return { payload, contentType, objectKey: `catalog/${slug}-${version}.${ext}` };
}
