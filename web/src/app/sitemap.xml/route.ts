import { getMarketplaceCatalog } from "@/lib/marketplace/queries";
import { SITE_URL, xmlEscape } from "@/lib/seo";

export const dynamic = "force-dynamic";

type SitemapEntry = {
  loc: string;
  lastmod?: string;
  changefreq: "daily" | "weekly" | "monthly";
  priority: string;
};

/**
 * Serves a dynamic XML sitemap for all indexable UniMe routes and catalog items.
 */
export async function GET() {
  const entries: SitemapEntry[] = [
    {
      loc: `${SITE_URL}/`,
      changefreq: "weekly",
      priority: "1.0",
    },
    {
      loc: `${SITE_URL}/marketplace`,
      changefreq: "daily",
      priority: "0.9",
    },
    {
      loc: `${SITE_URL}/marketplace/guides`,
      changefreq: "weekly",
      priority: "0.8",
    },
    {
      loc: `${SITE_URL}/marketplace/methodology`,
      changefreq: "monthly",
      priority: "0.7",
    },
    {
      loc: `${SITE_URL}/student-tools`,
      changefreq: "weekly",
      priority: "0.8",
    },
  ];

  try {
    const catalog = await getMarketplaceCatalog();

    for (const category of catalog.categories) {
      if (category.kind === "p2p") continue;
      entries.push({
        loc: `${SITE_URL}/marketplace/${category.slug}`,
        changefreq: "daily",
        priority: "0.8",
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
        lastmod: latestDate,
        changefreq: "daily",
        priority: "0.7",
      });
    }
  } catch {
    // Fallback cleanly to core static routes if the catalog database is unavailable.
  }

  const urlsXml = entries
    .map((entry) => {
      const lastmodTag = entry.lastmod ? `<lastmod>${xmlEscape(entry.lastmod)}</lastmod>` : "";
      return `<url><loc>${xmlEscape(entry.loc)}</loc>${lastmodTag}<changefreq>${entry.changefreq}</changefreq><priority>${entry.priority}</priority></url>`;
    })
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
