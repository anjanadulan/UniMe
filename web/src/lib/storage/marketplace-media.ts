import { env } from "cloudflare:workers";

export const R2_MEDIA_PUBLIC_BASE = (
  process.env.NEXT_PUBLIC_R2_MEDIA_URL ||
  "https://pub-d721dd5f63f3403c8489a5c76af8d50e.r2.dev"
).replace(/\/+$/, "");

const MAX_MEDIA_BYTES = 5 * 1024 * 1024;
const EXT_BY_MIME: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/jpg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/avif": "avif",
};

type MediaEnv = {
  MARKETPLACE_MEDIA?: R2Bucket;
};

function getMarketplaceBucket(): R2Bucket | null {
  return (env as unknown as MediaEnv).MARKETPLACE_MEDIA ?? null;
}

export function isMarketplaceMediaConfigured(): boolean {
  return getMarketplaceBucket() !== null;
}

export async function uploadCatalogImageToR2(
  slug: string,
  body: ArrayBuffer | Blob,
  contentType: string
): Promise<string> {
  const bucket = getMarketplaceBucket();
  if (!bucket) {
    throw new Error("Marketplace R2 bucket (MARKETPLACE_MEDIA) is not configured.");
  }

  const normalizedMime = contentType.split(";")[0].trim().toLowerCase();
  const ext = EXT_BY_MIME[normalizedMime];
  if (!ext) {
    throw new Error("Unsupported image format. Use JPEG, PNG, WebP, or AVIF.");
  }

  const payload = body instanceof Blob ? await body.arrayBuffer() : body;
  if (payload.byteLength <= 0 || payload.byteLength > MAX_MEDIA_BYTES) {
    throw new Error("Image must be 5 MB or smaller.");
  }

  const normalizedContentType =
    normalizedMime === "image/jpg" ? "image/jpeg" : normalizedMime;
  const objectKey = `catalog/${slug}.${ext}`;

  await bucket.put(objectKey, payload, {
    httpMetadata: {
      contentType: normalizedContentType,
      cacheControl: "public, max-age=31536000, immutable",
    },
  });

  return `${R2_MEDIA_PUBLIC_BASE}/${objectKey}`;
}

export async function mirrorUrlToMarketplaceR2(
  slug: string,
  sourceUrl: string
): Promise<string> {
  if (sourceUrl.startsWith(R2_MEDIA_PUBLIC_BASE)) {
    return sourceUrl;
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 6000);
  try {
    const res = await fetch(sourceUrl, {
      signal: controller.signal,
      headers: {
        "User-Agent":
          "UniMeStudentPlatform/1.0 (https://uni-me.aw1.workers.dev; contact@uni-me.aw1.workers.dev)",
        Accept: "image/avif,image/webp,image/apng,image/*,*/*;q=0.8",
      },
      redirect: "follow",
    });

    if (!res.ok) {
      throw new Error(`Image fetch returned HTTP ${res.status}.`);
    }

    const mime = (res.headers.get("content-type") || "")
      .split(";")[0]
      .trim()
      .toLowerCase();
    if (!EXT_BY_MIME[mime]) {
      throw new Error(`Unsupported image MIME type: ${mime || "unknown"}`);
    }

    const bytes = await res.arrayBuffer();
    return await uploadCatalogImageToR2(slug, bytes, mime);
  } finally {
    clearTimeout(timeout);
  }
}
