import { BUYING_GUIDES } from "@/lib/marketplace/guides";
import { getMarketplaceCatalog } from "@/lib/marketplace/queries";
import { SITE_URL, xmlEscape } from "@/lib/seo";

export const dynamic = "force-dynamic";

const SITE_LASTMOD = "2026-12-08";

type SitemapEntry = {
  loc: string;
  lastmod: string;
};

/**
 * Serves a dynamic XML sitemap for all indexable UniMe routes, guides,
 * trust pages, categories, and catalog items with accurate <lastmod> dates.
 */
export async function GET() {
  const entries: SitemapEntry[] = [
    { loc: `${SITE_URL}/`, lastmod: SITE_LASTMOD },
    { loc: `${SITE_URL}/marketplace`, lastmod: SITE_LASTMOD },
    { loc: `${SITE_URL}/marketplace/guides`, lastmod: SITE_LASTMOD },
    ...BUYING_GUIDES.map((guide) => ({
      loc: `${SITE_URL}/marketplace/guides/${guide.slug}`,
      lastmod: guide.dateModified,
    })),
    { loc: `${SITE_URL}/marketplace/methodology`, lastmod: SITE_LASTMOD },
    { loc: `${SITE_URL}/student-tools`, lastmod: SITE_LASTMOD },
    { loc: `${SITE_URL}/about`, lastmod: SITE_LASTMOD },
    { loc: `${SITE_URL}/privacy`, lastmod: SITE_LASTMOD },
    { loc: `${SITE_URL}/terms`, lastmod: SITE_LASTMOD },
    { loc: `${SITE_URL}/contact`, lastmod: SITE_LASTMOD },
  ];

  try {
    const catalog = await getMarketplaceCatalog();

    let latestCatalogDate = SITE_LASTMOD;
    const latestByCategory = new Map<string, string>();

    for (const product of catalog.products) {
      let latestDate: string | undefined;
      for (const offer of product.offers) {
        const candidate = offer.lastCheckedAt?.slice(0, 10);
        if (candidate && /^\d{4}-\d{2}-\d{2}$/.test(candidate)) {
          if (!latestDate || candidate > latestDate) {
            latestDate = candidate;
          }
        }
      }
      const itemLastMod = latestDate ?? SITE_LASTMOD;
      if (itemLastMod > latestCatalogDate) latestCatalogDate = itemLastMod;

      const prevCat = latestByCategory.get(product.categoryId);
      if (!prevCat || itemLastMod > prevCat) {
        latestByCategory.set(product.categoryId, itemLastMod);
      }
    }

    entries[1].lastmod = latestCatalogDate;

    for (const category of catalog.categories) {
      if (category.kind === "p2p") continue;
      entries.push({
        loc: `${SITE_URL}/marketplace/${category.slug}`,
        lastmod: latestByCategory.get(category.id) ?? SITE_LASTMOD,
      });
    }

    for (const product of catalog.products) {
      let latestDate: string | undefined;
      for (const offer of product.offers) {
        const candidate = offer.lastCheckedAt?.slice(0, 10);
        if (candidate && /^\d{4}-\d{2}-\d{2}$/.test(candidate)) {
          if (!latestDate || candidate > latestDate) {
            latestDate = candidate;
          }
        }
      }

      entries.push({
        loc: `${SITE_URL}/marketplace/item/${product.slug}`,
        lastmod: latestDate ?? SITE_LASTMOD,
      });
    }
  } catch {
    // Fallback cleanly to core static routes if the catalog database is unavailable.
  }

  const urlsXml = entries
    .map(
      (entry) =>
        `<url><loc>${xmlEscape(entry.loc)}</loc><lastmod>${xmlEscape(entry.lastmod)}</lastmod></url>`
    )
    .join("");

  const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${urlsXml}</urlset>\n`;

  return new Response(xml, {
    status: 200,
    headers: {
      "Content-Type": "application/xml; charset=utf-8",
      "Cache-Control": "public, s-maxage=3600, stale-while-revalidate=86400",
    },
  });
}
