import { sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { getDb } from "@/db";
import { catalogProducts } from "@/db/schema";
import { getAdminContext } from "@/lib/auth/admin";
import { CatalogImageError, readCatalogProductForm } from "@/lib/marketplace/image-upload";
import {
  isMarketplaceMediaConfigured,
  mirrorUrlToMarketplaceR2,
  uploadCatalogImageToR2,
} from "@/lib/storage/marketplace-media";

const ADMIN_PATH = "/admin/marketplace";

function toSlug(raw: string): string {
  return raw
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);
}

const addProductSchema = z.object({
  categoryId: z.string().uuid(),
  name: z.string().trim().min(3).max(140),
  brand: z.string().trim().max(60).optional(),
  imageUrl: z.string().trim().url().max(500).optional(),
  shortSpecs: z.string().trim().min(6).max(240),
  tags: z.string().trim().max(200).optional(),
  isPopular: z.boolean().optional(),
});

// A dedicated multipart route keeps large photos out of the server-action transport.
export async function POST(request: NextRequest) {
  const host = request.headers.get("host") ?? request.nextUrl.host;
  const origin = `${request.nextUrl.protocol}//${host}`;
  if (request.headers.get("origin") !== origin || !(await getAdminContext(request.headers))) {
    return NextResponse.json({ error: "Administrator access required." }, { status: 403 });
  }

  function feedback(key: "error" | "ok", message: string) {
    const url = new URL(ADMIN_PATH, origin);
    url.searchParams.set(key, message);
    return NextResponse.redirect(url, 303);
  }

  let formData: FormData;
  try {
    formData = await readCatalogProductForm(request);
  } catch (error) {
    return feedback("error", error instanceof CatalogImageError ? error.message : "Invalid product form.");
  }

  const parsed = addProductSchema.safeParse({
    categoryId: String(formData.get("categoryId") ?? ""),
    name: String(formData.get("name") ?? ""),
    brand: String(formData.get("brand") ?? "").trim() || undefined,
    imageUrl: String(formData.get("imageUrl") ?? "").trim() || undefined,
    shortSpecs: String(formData.get("shortSpecs") ?? ""),
    tags: String(formData.get("tags") ?? "").trim() || undefined,
    isPopular: formData.get("isPopular") === "on",
  });

  if (!parsed.success) {
    return feedback("error", "Invalid product fields.");
  }

  const slug = toSlug(parsed.data.name);
  if (!slug) {
    return feedback("error", "Could not generate slug.");
  }

  let resolvedImageUrl: string | null = parsed.data.imageUrl ?? null;
  const imageFile = formData.get("imageFile");
  if (imageFile instanceof File && (imageFile.name || imageFile.size > 0)) {
    if (!isMarketplaceMediaConfigured()) {
      return feedback("error", "R2 media storage is not configured.");
    }
    try {
      resolvedImageUrl = await uploadCatalogImageToR2(
        slug,
        imageFile,
        imageFile.type
      );
    } catch (err) {
      return feedback("error", err instanceof CatalogImageError ? err.message : "Image upload failed.");
    }
  } else if (resolvedImageUrl && isMarketplaceMediaConfigured()) {
    try {
      resolvedImageUrl = await mirrorUrlToMarketplaceR2(
        slug,
        resolvedImageUrl
      );
    } catch {
      /* Keep source URL fallback if mirroring fails */
    }
  }

  const tags = (parsed.data.tags ?? "")
    .split(",")
    .map((t) => t.trim().toLowerCase())
    .filter(Boolean)
    .slice(0, 8);

  const db = getDb();
  await db
    .insert(catalogProducts)
    .values({
      categoryId: parsed.data.categoryId,
      slug,
      name: parsed.data.name,
      brand: parsed.data.brand ?? null,
      imageUrl: resolvedImageUrl,
      shortSpecs: parsed.data.shortSpecs,
      tags,
      isPopular: Boolean(parsed.data.isPopular),
      isActive: true,
    })
    .onConflictDoUpdate({
      target: catalogProducts.slug,
      set: {
        categoryId: sql`excluded.category_id`,
        name: sql`excluded.name`,
        brand: sql`excluded.brand`,
        imageUrl: sql`coalesce(excluded.image_url, ${catalogProducts.imageUrl})`,
        shortSpecs: sql`excluded.short_specs`,
        tags: sql`excluded.tags`,
        isPopular: sql`excluded.is_popular`,
        updatedAt: sql`now()`,
      },
    });

  revalidatePath("/marketplace");
  revalidatePath(ADMIN_PATH);
  return feedback("ok", "Product saved.");
}
