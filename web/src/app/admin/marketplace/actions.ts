"use server";

import { eq, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { getDb } from "@/db";
import { catalogOffers, catalogProducts } from "@/db/schema";
import { requireAdminContext } from "@/lib/auth/admin";
import { fetchStorePriceFromUrl } from "@/lib/marketplace/price-sync";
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

export async function addCatalogProductAction(formData: FormData): Promise<void> {
  await requireAdminContext(ADMIN_PATH);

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
    redirect(`${ADMIN_PATH}?error=Invalid+product+fields`);
  }

  const slug = toSlug(parsed.data.name);
  if (!slug) {
    redirect(`${ADMIN_PATH}?error=Could+not+generate+slug`);
  }

  let resolvedImageUrl: string | null = parsed.data.imageUrl ?? null;
  const imageFile = formData.get("imageFile");
  if (imageFile instanceof File && imageFile.size > 0) {
    if (!isMarketplaceMediaConfigured()) {
      redirect(`${ADMIN_PATH}?error=R2+media+storage+is+not+configured`);
    }
    try {
      resolvedImageUrl = await uploadCatalogImageToR2(
        slug,
        imageFile,
        imageFile.type
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Image upload failed";
      redirect(`${ADMIN_PATH}?error=${encodeURIComponent(msg)}`);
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
  redirect(`${ADMIN_PATH}?ok=Product+saved`);
}

const upsertOfferSchema = z.object({
  productId: z.string().uuid(),
  vendorId: z.string().uuid(),
  productUrl: z.string().trim().url().max(500),
  priceLkr: z.coerce.number().int().min(50).max(5_000_000),
  inStock: z.boolean(),
});

export async function upsertOfferAction(formData: FormData): Promise<void> {
  await requireAdminContext(ADMIN_PATH);

  const parsed = upsertOfferSchema.safeParse({
    productId: String(formData.get("productId") ?? ""),
    vendorId: String(formData.get("vendorId") ?? ""),
    productUrl: String(formData.get("productUrl") ?? ""),
    priceLkr: formData.get("priceLkr"),
    inStock: formData.get("inStock") === "on",
  });

  if (!parsed.success) {
    redirect(`${ADMIN_PATH}?error=Invalid+offer+fields`);
  }

  const db = getDb();
  await db
    .insert(catalogOffers)
    .values({
      productId: parsed.data.productId,
      vendorId: parsed.data.vendorId,
      productUrl: parsed.data.productUrl,
      priceLkr: parsed.data.priceLkr,
      inStock: parsed.data.inStock,
      fetchStatus: "manual",
      lastCheckedAt: new Date(),
      updatedAt: new Date(),
    })
    .onConflictDoUpdate({
      target: [catalogOffers.productId, catalogOffers.vendorId],
      set: {
        productUrl: sql`excluded.product_url`,
        priceLkr: sql`excluded.price_lkr`,
        inStock: sql`excluded.in_stock`,
        fetchStatus: "manual",
        lastCheckedAt: sql`now()`,
        updatedAt: sql`now()`,
      },
    });

  revalidatePath("/marketplace");
  revalidatePath(ADMIN_PATH);
  redirect(`${ADMIN_PATH}?ok=Store+offer+saved`);
}

export async function syncOfferPriceAction(formData: FormData): Promise<void> {
  await requireAdminContext(ADMIN_PATH);

  const offerId = String(formData.get("offerId") ?? "");
  if (!z.string().uuid().safeParse(offerId).success) {
    redirect(`${ADMIN_PATH}?error=Invalid+offer+ID`);
  }

  const db = getDb();
  const [offer] = await db
    .select()
    .from(catalogOffers)
    .where(eq(catalogOffers.id, offerId))
    .limit(1);

  if (!offer) {
    redirect(`${ADMIN_PATH}?error=Offer+not+found`);
  }

  const result = await fetchStorePriceFromUrl(offer.productUrl);
  if (!result.ok) {
    await db
      .update(catalogOffers)
      .set({
        fetchStatus: "error",
        lastCheckedAt: new Date(),
        updatedAt: new Date(),
      })
      .where(eq(catalogOffers.id, offerId));
    revalidatePath(ADMIN_PATH);
    redirect(`${ADMIN_PATH}?error=${encodeURIComponent(result.error)}`);
  }

  await db
    .update(catalogOffers)
    .set({
      priceLkr: result.priceLkr,
      inStock: result.inStock,
      fetchStatus: "ok",
      lastCheckedAt: new Date(),
      updatedAt: new Date(),
    })
    .where(eq(catalogOffers.id, offerId));

  revalidatePath("/marketplace");
  revalidatePath(ADMIN_PATH);
  redirect(
    `${ADMIN_PATH}?ok=${encodeURIComponent(`Synced Rs. ${result.priceLkr.toLocaleString("en-LK")} (${result.source})`)}`
  );
}

export async function deleteOfferAction(formData: FormData): Promise<void> {
  await requireAdminContext(ADMIN_PATH);

  const offerId = String(formData.get("offerId") ?? "");
  if (!z.string().uuid().safeParse(offerId).success) {
    redirect(`${ADMIN_PATH}?error=Invalid+offer+ID`);
  }

  const db = getDb();
  await db.delete(catalogOffers).where(eq(catalogOffers.id, offerId));
  revalidatePath("/marketplace");
  revalidatePath(ADMIN_PATH);
  redirect(`${ADMIN_PATH}?ok=Offer+removed`);
}
