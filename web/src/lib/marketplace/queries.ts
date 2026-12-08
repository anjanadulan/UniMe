import { asc, desc, eq } from "drizzle-orm";
import { getDb, isDatabaseConfigured } from "@/db";
import {
  catalogOffers,
  catalogProducts,
  catalogVendors,
  marketplaceCategories,
} from "@/db/schema";
import { PRODUCT_COMPATIBILITY_NOTES } from "./guides";

export type OfferVerificationState = "verified" | "stale" | "unverified";

export type MarketplaceCategoryDTO = {
  id: string;
  slug: string;
  name: string;
  shortName: string;
  description: string;
  kind: "catalog" | "p2p";
  sortOrder: number;
  productCount: number;
};

export type MarketplaceVendorDTO = {
  id: string;
  slug: string;
  name: string;
  websiteUrl: string;
  city: string;
  specialty: string;
  parserType: string;
};

export type MarketplaceOfferDTO = {
  id: string;
  vendorId: string;
  vendorSlug: string;
  vendorName: string;
  vendorCity: string;
  vendorWebsite: string;
  productUrl: string;
  priceLkr: number;
  inStock: boolean;
  fetchStatus: string;
  lastCheckedAt: string;
  isExactListing: boolean;
  verificationState: OfferVerificationState;
};

export type MarketplaceProductDTO = {
  id: string;
  slug: string;
  name: string;
  brand: string | null;
  imageUrl: string | null;
  shortSpecs: string;
  tags: string[];
  isPopular: boolean;
  categoryId: string;
  categorySlug: string;
  categoryName: string;
  categoryShortName: string;
  lowestPriceLkr: number | null;
  highestPriceLkr: number | null;
  savingsLkr: number;
  inStockCount: number;
  verifiedOfferCount: number;
  verifiedInStockCount: number;
  verifiedLowestPriceLkr: number | null;
  verifiedHighestPriceLkr: number | null;
  verifiedSavingsLkr: number;
  hasVerifiedOffers: boolean;
  offers: MarketplaceOfferDTO[];
};

const STALE_OFFER_MAX_AGE_MS = 30 * 24 * 60 * 60 * 1000;

/**
 * Returns true when a retailer URL points to a generic store search page
 * instead of an exact canonical product/SKU listing.
 */
export function isSearchListingUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl);
    const path = parsed.pathname.toLowerCase();
    const params = parsed.searchParams;
    if (
      params.has("s") ||
      params.has("q") ||
      params.has("keyword") ||
      params.has("search") ||
      params.has("post_type")
    ) {
      return true;
    }
    if (
      path === "/" ||
      path.includes("/search") ||
      path.endsWith("search.asp") ||
      path.endsWith("search.php")
    ) {
      return true;
    }
    return false;
  } catch {
    return true;
  }
}

/**
 * Builds a resilient Google `site:` search URL for a retailer when an offer does
 * not yet have a verified exact SKU URL, avoiding broken store-side search routes.
 */
export function buildRetailerSearchFallbackUrl(
  vendorWebsite: string,
  productName: string
): string {
  let host = "";
  try {
    host = new URL(vendorWebsite).hostname.replace(/^www\./i, "");
  } catch {
    host = "";
  }

  const parenCapacities =
    productName
      .match(/\(([^)]+)\)/g)
      ?.flatMap((group) => group.match(/\b\d+(?:GB|TB|MB|W|V|mAh)\b/gi) ?? []) ?? [];

  const stripped = productName
    .replace(/\([^)]*\)/g, " ")
    .replace(/\bcompatible\b/gi, " ")
    .replace(/[+&/]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();

  const base = stripped.length >= 6 ? stripped : productName.trim();
  const missingCaps = parenCapacities.filter(
    (cap) => !base.toLowerCase().includes(cap.toLowerCase())
  );
  const terms = [base, ...missingCaps].join(" ").split(/\s+/).slice(0, 7).join(" ");
  const query = host ? `site:${host} ${terms}` : terms;

  return `https://www.google.com/search?q=${encodeURIComponent(query)}`;
}

export function classifyOfferVerification(offer: {
  productUrl: string;
  fetchStatus: string;
  lastCheckedAt: Date;
}): { isExactListing: boolean; verificationState: OfferVerificationState } {
  const isExactListing = !isSearchListingUrl(offer.productUrl);
  if (!isExactListing || offer.fetchStatus === "error") {
    return { isExactListing, verificationState: "unverified" };
  }
  const ageMs = Date.now() - offer.lastCheckedAt.getTime();
  if (offer.fetchStatus === "stale" || (Number.isFinite(ageMs) && ageMs > STALE_OFFER_MAX_AGE_MS)) {
    return { isExactListing, verificationState: "stale" };
  }
  return { isExactListing, verificationState: "verified" };
}

export function formatLkr(amount: number): string {
  return `Rs. ${amount.toLocaleString("en-LK")}`;
}

export function formatAbsoluteCheckedDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "Unrecorded";
  return new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "Asia/Colombo",
  }).format(date);
}

export function formatRelativeChecked(iso: string): string {
  const diffMs = Date.now() - new Date(iso).getTime();
  if (!Number.isFinite(diffMs) || diffMs < 60_000) return "Just now";
  const mins = Math.floor(diffMs / 60_000);
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  return `${days}d ago`;
}

export async function getMarketplaceCatalog(): Promise<{
  categories: MarketplaceCategoryDTO[];
  vendors: MarketplaceVendorDTO[];
  products: MarketplaceProductDTO[];
  configured: boolean;
}> {
  if (!isDatabaseConfigured()) {
    return { categories: [], vendors: [], products: [], configured: false };
  }

  const db = getDb();

  const [categoryRows, vendorRows, productRows, offerRows] = await Promise.all([
    db
      .select()
      .from(marketplaceCategories)
      .where(eq(marketplaceCategories.isActive, true))
      .orderBy(asc(marketplaceCategories.sortOrder)),
    db
      .select()
      .from(catalogVendors)
      .where(eq(catalogVendors.isActive, true))
      .orderBy(asc(catalogVendors.name)),
    db
      .select()
      .from(catalogProducts)
      .where(eq(catalogProducts.isActive, true))
      .orderBy(desc(catalogProducts.isPopular), asc(catalogProducts.name)),
    db
      .select()
      .from(catalogOffers)
      .orderBy(asc(catalogOffers.priceLkr)),
  ]);

  const catById = new Map(categoryRows.map((c) => [c.id, c]));
  const vendorById = new Map(vendorRows.map((v) => [v.id, v]));
  const offersByProduct = new Map<string, MarketplaceOfferDTO[]>();

  for (const offer of offerRows) {
    const vendor = vendorById.get(offer.vendorId);
    if (!vendor) continue;
    const { isExactListing, verificationState } = classifyOfferVerification({
      productUrl: offer.productUrl,
      fetchStatus: offer.fetchStatus,
      lastCheckedAt: offer.lastCheckedAt,
    });
    const list = offersByProduct.get(offer.productId) ?? [];
    list.push({
      id: offer.id,
      vendorId: vendor.id,
      vendorSlug: vendor.slug,
      vendorName: vendor.name,
      vendorCity: vendor.city,
      vendorWebsite: vendor.websiteUrl,
      productUrl: offer.productUrl,
      priceLkr: offer.priceLkr,
      inStock: offer.inStock,
      fetchStatus: offer.fetchStatus,
      lastCheckedAt: offer.lastCheckedAt.toISOString(),
      isExactListing,
      verificationState,
    });
    offersByProduct.set(offer.productId, list);
  }

  const countByCat = new Map<string, number>();
  const products: MarketplaceProductDTO[] = [];

  for (const prod of productRows) {
    const cat = catById.get(prod.categoryId);
    if (!cat) continue;
    countByCat.set(cat.id, (countByCat.get(cat.id) ?? 0) + 1);

    const stateRank: Record<OfferVerificationState, number> = {
      verified: 0,
      stale: 1,
      unverified: 2,
    };

    const offers = (offersByProduct.get(prod.id) ?? []).sort((a, b) => {
      if (stateRank[a.verificationState] !== stateRank[b.verificationState]) {
        return stateRank[a.verificationState] - stateRank[b.verificationState];
      }
      if (a.inStock !== b.inStock) return a.inStock ? -1 : 1;
      return a.priceLkr - b.priceLkr;
    });

    const verifiedOffers = offers.filter((o) => o.verificationState === "verified");
    const verifiedInStock = verifiedOffers.filter((o) => o.inStock);
    const verifiedPool = verifiedInStock.length > 0 ? verifiedInStock : verifiedOffers;
    const verifiedPrices = verifiedPool.map((o) => o.priceLkr);
    const verifiedLowestPriceLkr =
      verifiedPrices.length > 0 ? Math.min(...verifiedPrices) : null;
    const verifiedHighestPriceLkr =
      verifiedPrices.length > 0 ? Math.max(...verifiedPrices) : null;
    const verifiedSavingsLkr =
      verifiedLowestPriceLkr !== null && verifiedHighestPriceLkr !== null
        ? verifiedHighestPriceLkr - verifiedLowestPriceLkr
        : 0;

    const inStockOffers = offers.filter((o) => o.inStock);
    const fallbackPool = inStockOffers.length > 0 ? inStockOffers : offers;
    const fallbackPrices = fallbackPool.map((o) => o.priceLkr);
    const lowestPriceLkr =
      verifiedLowestPriceLkr ??
      (fallbackPrices.length > 0 ? Math.min(...fallbackPrices) : null);
    const highestPriceLkr =
      verifiedHighestPriceLkr ??
      (fallbackPrices.length > 0 ? Math.max(...fallbackPrices) : null);

    products.push({
      id: prod.id,
      slug: prod.slug,
      name: prod.name,
      brand: prod.brand,
      imageUrl: prod.imageUrl ?? null,
      shortSpecs: prod.shortSpecs,
      tags: prod.tags,
      isPopular: prod.isPopular,
      categoryId: cat.id,
      categorySlug: cat.slug,
      categoryName: cat.name,
      categoryShortName: cat.shortName,
      lowestPriceLkr,
      highestPriceLkr,
      savingsLkr:
        verifiedOffers.length > 0
          ? verifiedSavingsLkr
          : lowestPriceLkr !== null && highestPriceLkr !== null
            ? highestPriceLkr - lowestPriceLkr
            : 0,
      inStockCount:
        verifiedOffers.length > 0 ? verifiedInStock.length : inStockOffers.length,
      verifiedOfferCount: verifiedOffers.length,
      verifiedInStockCount: verifiedInStock.length,
      verifiedLowestPriceLkr,
      verifiedHighestPriceLkr,
      verifiedSavingsLkr,
      hasVerifiedOffers: verifiedOffers.length > 0,
      offers,
    });
  }

  const categories: MarketplaceCategoryDTO[] = categoryRows.map((c) => ({
    id: c.id,
    slug: c.slug,
    name: c.name,
    shortName: c.shortName,
    description: c.description,
    kind: c.kind === "p2p" ? "p2p" : "catalog",
    sortOrder: c.sortOrder,
    productCount: countByCat.get(c.id) ?? 0,
  }));

  const vendors: MarketplaceVendorDTO[] = vendorRows.map((v) => ({
    id: v.id,
    slug: v.slug,
    name: v.name,
    websiteUrl: v.websiteUrl,
    city: v.city,
    specialty: v.specialty,
    parserType: v.parserType,
  }));

  return { categories, vendors, products, configured: true };
}

/**
 * Selects 4 relevant related products for an item page using curated compatibility
 * pairings first, then circular category neighbors + shared tags so every item in
 * the catalog receives multiple contextual internal links (eliminating single-link orphans).
 */
export async function getCatalogProductBySlug(slug: string): Promise<{
  product: MarketplaceProductDTO | null;
  related: MarketplaceProductDTO[];
}> {
  const { products } = await getMarketplaceCatalog();
  const product = products.find((p) => p.slug === slug) ?? null;
  if (!product) return { product: null, related: [] };

  const bySlug = new Map(products.map((p) => [p.slug, p]));
  const picked: MarketplaceProductDTO[] = [];
  const seen = new Set<string>([product.slug]);

  const note = PRODUCT_COMPATIBILITY_NOTES[product.slug];
  if (note) {
    for (const pairing of note.recommendedPairings) {
      const target = bySlug.get(pairing.slug);
      if (target && !seen.has(target.slug) && picked.length < 4) {
        picked.push(target);
        seen.add(target.slug);
      }
    }
  }

  const sameCategory = products
    .filter((p) => p.categoryId === product.categoryId)
    .sort((a, b) => a.slug.localeCompare(b.slug));
  const currentIdx = sameCategory.findIndex((p) => p.slug === product.slug);

  if (currentIdx >= 0 && sameCategory.length > 1) {
    // Pick deterministic forward & backward circular neighbors so every item in the category
    // gets linked from multiple sibling items rather than always linking the same top 4.
    const offsets = [1, 2, sameCategory.length - 1, 3, sameCategory.length - 2];
    for (const offset of offsets) {
      if (picked.length >= 4) break;
      const candidate = sameCategory[(currentIdx + offset) % sameCategory.length];
      if (candidate && !seen.has(candidate.slug)) {
        picked.push(candidate);
        seen.add(candidate.slug);
      }
    }
  }

  // Fallback fill by shared tag affinity if a category is small
  if (picked.length < 4) {
    const productTags = new Set(product.tags);
    const others = products
      .filter((p) => !seen.has(p.slug))
      .sort((a, b) => {
        const scoreA = a.tags.filter((t) => productTags.has(t)).length;
        const scoreB = b.tags.filter((t) => productTags.has(t)).length;
        return scoreB - scoreA || a.slug.localeCompare(b.slug);
      });
    for (const candidate of others) {
      if (picked.length >= 4) break;
      picked.push(candidate);
      seen.add(candidate.slug);
    }
  }

  return { product, related: picked };
}
