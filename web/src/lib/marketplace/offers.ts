import type { MarketplaceOfferDTO, MarketplaceProductDTO } from "./queries";

/** Apply the catalog's verified-first pricing policy only to qualifying offers. */
export function summarizeOffers(offers: MarketplaceOfferDTO[]) {
  const verified = offers.filter((offer) => offer.verificationState === "verified");
  const comparable = verified.length ? verified : offers;
  const available = comparable.filter((offer) => offer.inStock === true);
  const pool = available.length ? available : comparable;

  let bestOffer: MarketplaceOfferDTO | null = null;
  let highestPriceLkr: number | null = null;
  for (const offer of pool) {
    if (!bestOffer || offer.priceLkr < bestOffer.priceLkr) bestOffer = offer;
    highestPriceLkr = Math.max(highestPriceLkr ?? 0, offer.priceLkr);
  }
  const lowestPriceLkr = bestOffer?.priceLkr ?? null;
  const savingsLkr = highestPriceLkr !== null && lowestPriceLkr !== null
    ? highestPriceLkr - lowestPriceLkr
    : 0;
  const hasVerifiedOffers = verified.length > 0;
  return {
    offers,
    bestOffer,
    lowestPriceLkr,
    highestPriceLkr,
    savingsLkr,
    inStockCount: offers.filter((offer) => offer.inStock === true).length,
    hasVerifiedOffers,
    verifiedOfferCount: verified.length,
    verifiedInStockCount: hasVerifiedOffers ? available.length : 0,
    verifiedLowestPriceLkr: hasVerifiedOffers ? lowestPriceLkr : null,
    verifiedHighestPriceLkr: hasVerifiedOffers ? highestPriceLkr : null,
    verifiedSavingsLkr: hasVerifiedOffers ? savingsLkr : 0,
  };
}

type CardFilters = {
  vendorFilter?: string;
  inStockOnly?: boolean;
  query?: string;
  includeCategory?: boolean;
};

/** Return a card whose vendor, price, stock, savings and sort keys share the same scope. */
export function matchProductCard(
  product: MarketplaceProductDTO,
  { vendorFilter = "all", inStockOnly = false, query = "", includeCategory = false }: CardFilters
): MarketplaceProductDTO | null {
  const q = query.trim().toLowerCase();
  const matchesProduct = !q || [
    product.name,
    product.brand ?? "",
    product.shortSpecs,
    ...(includeCategory ? [product.categoryName] : []),
    ...product.tags,
  ].join(" ").toLowerCase().includes(q);

  if (vendorFilter === "all" && !inStockOnly && matchesProduct) return product;
  const matches = product.offers.filter((offer) =>
    (vendorFilter === "all" || offer.vendorSlug === vendorFilter) &&
    (!inStockOnly || offer.inStock === true) &&
    (matchesProduct || offer.vendorName.toLowerCase().includes(q))
  );
  return matches.length ? { ...product, ...summarizeOffers(matches) } : null;
}
