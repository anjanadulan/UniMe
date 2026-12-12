import { env } from "cloudflare:workers";
import { prepareCatalogImage, readCatalogBody } from "@/lib/marketplace/image-upload";

export const R2_MEDIA_PUBLIC_BASE = (
  process.env.NEXT_PUBLIC_R2_MEDIA_URL ||
  "https://pub-d721dd5f63f3403c8489a5c76af8d50e.r2.dev"
).replace(/\/+$/, "");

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

  const image = await prepareCatalogImage(slug, body, contentType);
  await bucket.put(image.objectKey, image.payload, {
    httpMetadata: {
      contentType: image.contentType,
      cacheControl: "public, max-age=31536000, immutable",
    },
  });

  return `${R2_MEDIA_PUBLIC_BASE}/${image.objectKey}`;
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

    const mime = res.headers.get("content-type") ?? "";
    const bytes = await readCatalogBody(res);
    return await uploadCatalogImageToR2(slug, bytes, mime);
  } finally {
    clearTimeout(timeout);
  }
}
