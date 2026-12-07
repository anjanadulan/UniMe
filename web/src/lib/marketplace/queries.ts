import { asc, desc, eq } from "drizzle-orm";
import { getDb, isDatabaseConfigured } from "@/db";
import {
  catalogOffers,
  catalogProducts,
  catalogVendors,
  marketplaceCategories,
} from "@/db/schema";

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
  offers: MarketplaceOfferDTO[];
};

export function formatLkr(amount: number): string {
  return `Rs. ${amount.toLocaleString("en-LK")}`;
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
    });
    offersByProduct.set(offer.productId, list);
  }

  const countByCat = new Map<string, number>();
  const products: MarketplaceProductDTO[] = [];

  for (const prod of productRows) {
    const cat = catById.get(prod.categoryId);
    if (!cat) continue;
    countByCat.set(cat.id, (countByCat.get(cat.id) ?? 0) + 1);

    const offers = (offersByProduct.get(prod.id) ?? []).sort((a, b) => {
      if (a.inStock !== b.inStock) return a.inStock ? -1 : 1;
      return a.priceLkr - b.priceLkr;
    });

    const inStockOffers = offers.filter((o) => o.inStock);
    const pricePool = inStockOffers.length > 0 ? inStockOffers : offers;
    const prices = pricePool.map((o) => o.priceLkr);
    const lowestPriceLkr = prices.length > 0 ? Math.min(...prices) : null;
    const highestPriceLkr = prices.length > 0 ? Math.max(...prices) : null;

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
        lowestPriceLkr !== null && highestPriceLkr !== null
          ? highestPriceLkr - lowestPriceLkr
          : 0,
      inStockCount: inStockOffers.length,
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

export async function getCatalogProductBySlug(slug: string): Promise<{
  product: MarketplaceProductDTO | null;
  related: MarketplaceProductDTO[];
}> {
  const { products } = await getMarketplaceCatalog();
  const product = products.find((p) => p.slug === slug) ?? null;
  if (!product) return { product: null, related: [] };

  const related = products
    .filter((p) => p.categoryId === product.categoryId && p.id !== product.id)
    .slice(0, 4);

  return { product, related };
}
