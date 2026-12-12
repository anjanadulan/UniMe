"use server";

import { eq, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { getDb } from "@/db";
import { catalogOffers } from "@/db/schema";
import { requireAdminContext } from "@/lib/auth/admin";
import { fetchStorePriceFromUrl } from "@/lib/marketplace/price-sync";

const ADMIN_PATH = "/admin/marketplace";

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
        // Keep the previous price and observation date, but stop asserting availability.
        fetchStatus: "error",
        updatedAt: new Date(),
      })
      .where(eq(catalogOffers.id, offerId));
    revalidatePath("/marketplace");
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
