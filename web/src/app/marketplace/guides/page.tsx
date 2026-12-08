import type { Metadata } from "next";
import { ArrowLeft, ArrowUpRight, BookOpen, Calendar } from "lucide-react";
import Link from "next/link";
import AccountShell from "@/components/AccountShell";
import { getOptionalAuthenticatedContext } from "@/lib/auth/session";
import { BUYING_GUIDES } from "@/lib/marketplace/guides";
import { formatLkr, getMarketplaceCatalog } from "@/lib/marketplace/queries";
import { SITE_URL } from "@/lib/seo";
import "@/styles/marketplace.css";

const PAGE_TITLE = "Hardware Compatibility & Buying Guides | UniMe";
const PAGE_DESCRIPTION =
  "Read dedicated Sri Lankan student hardware guides for ESP32 DevKit V1, Arduino Uno R3 CH340G, and laptop NVMe SSD and RAM upgrades before ordering.";

export const metadata: Metadata = {
  title: PAGE_TITLE,
  description: PAGE_DESCRIPTION,
  alternates: {
    canonical: "/marketplace/guides",
  },
  openGraph: {
    title: PAGE_TITLE,
    description: PAGE_DESCRIPTION,
    url: "/marketplace/guides",
    siteName: "UniMe",
    type: "website",
    locale: "en_LK",
    images: [{ url: "/share.png", width: 1200, height: 630, alt: PAGE_TITLE }],
  },
  twitter: {
    card: "summary_large_image",
    title: PAGE_TITLE,
    description: PAGE_DESCRIPTION,
    images: ["/share.png"],
  },
};

export const dynamic = "force-dynamic";

export default async function MarketplaceGuidesPage() {
  const [authCtx, catalog] = await Promise.all([
    getOptionalAuthenticatedContext().catch(() => null),
    getMarketplaceCatalog(),
  ]);

  const profile = authCtx?.profile;
  const productBySlug = new Map(catalog.products.map((p) => [p.slug, p]));
  const pageUrl = `${SITE_URL}/marketplace/guides`;

  const schema = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "CollectionPage",
        "@id": `${pageUrl}#collection`,
        name: "UniMe Hardware Compatibility & Buying Guides",
        description: PAGE_DESCRIPTION,
        url: pageUrl,
        isPartOf: { "@id": `${SITE_URL}/#website` },
        mainEntity: {
          "@type": "ItemList",
          itemListElement: BUYING_GUIDES.map((guide, idx) => ({
            "@type": "ListItem",
            position: idx + 1,
            name: guide.title,
            url: `${SITE_URL}/marketplace/guides/${guide.slug}`,
          })),
        },
      },
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "Home", item: `${SITE_URL}/` },
          {
            "@type": "ListItem",
            position: 2,
            name: "Marketplace",
            item: `${SITE_URL}/marketplace`,
          },
          {
            "@type": "ListItem",
            position: 3,
            name: "Compatibility Guides",
            item: pageUrl,
          },
        ],
      },
    ],
  };

  return (
    <AccountShell
      profile={profile}
      rightSlot={
        !profile ? (
          <Link className="account-nav-link" href="/login">
            Sign in
          </Link>
        ) : undefined
      }
    >
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(schema) }}
      />
      <div className="mkt-wrap">
        <nav className="mkt-breadcrumb" aria-label="Breadcrumb">
          <Link
            href="/marketplace"
            style={{ display: "inline-flex", alignItems: "center", gap: "5px" }}
          >
            <ArrowLeft size={14} aria-hidden />
            Marketplace
          </Link>
          <span aria-hidden>/</span>
          <span style={{ color: "var(--ink)", fontWeight: 500 }}>Compatibility Guides</span>
        </nav>

        <section className="mkt-hero">
          <p className="mkt-eyebrow">UniMe Marketplace · Student Guides</p>
          <h1 className="mkt-hero__title">Compatibility &amp; buying guides for Sri Lankan students</h1>
          <p className="mkt-hero__lead">
            Practical, standalone hardware guides covering ESP32 boards, Arduino Uno R3 kits, and
            laptop RAM/SSD upgrades before you compare LKR prices across local Sri Lankan stores.
          </p>
        </section>

        <section aria-labelledby="guides-list-h" style={{ display: "flex", flexDirection: "column", gap: "18px" }}>
          <h2 id="guides-list-h" className="mkt-section-title">
            Published Hardware Guides ({BUYING_GUIDES.length})
          </h2>

          {BUYING_GUIDES.map((guide) => {
            const items = guide.featuredSlugs
              .slice(0, 4)
              .map((slug) => productBySlug.get(slug))
              .filter((item): item is NonNullable<typeof item> => Boolean(item));

            return (
              <article key={guide.slug} className="mkt-panel">
                <div className="mkt-section-head">
                  <div>
                    <div style={{ display: "flex", flexWrap: "wrap", gap: "10px", alignItems: "center" }}>
                      <span className="mkt-eyebrow">{guide.categoryLabel}</span>
                      <span className="mkt-stat-pill">
                        <Calendar size={12} aria-hidden />
                        <time dateTime={guide.dateModified}>8 Dec 2026</time> · {guide.readMinutes} min read
                      </span>
                    </div>
                    <h3 className="mkt-section-title" style={{ marginTop: "6px", fontSize: "21px" }}>
                      <Link
                        href={`/marketplace/guides/${guide.slug}`}
                        style={{ color: "inherit", textDecoration: "none" }}
                      >
                        {guide.title}
                      </Link>
                    </h3>
                  </div>
                  <Link href={`/marketplace/guides/${guide.slug}`} className="btn btn--primary">
                    <BookOpen size={15} aria-hidden />
                    <span>Read full guide</span>
                  </Link>
                </div>

                <p style={{ margin: 0, fontSize: "14.5px", lineHeight: 1.6, color: "var(--muted)" }}>
                  {guide.summary}
                </p>

                {items.length > 0 && (
                  <div style={{ display: "flex", flexWrap: "wrap", gap: "8px", paddingTop: "2px" }}>
                    {items.map((item) => (
                      <Link
                        key={item.id}
                        href={`/marketplace/item/${item.slug}`}
                        className="mkt-badge"
                        style={{ textDecoration: "none", padding: "6px 11px", color: "var(--ink)" }}
                      >
                        <span>{item.name}</span>
                        <span style={{ color: "var(--action)", fontWeight: 700 }}>
                          {item.hasVerifiedOffers && item.verifiedLowestPriceLkr !== null
                            ? formatLkr(item.verifiedLowestPriceLkr)
                            : item.lowestPriceLkr !== null
                              ? `~${formatLkr(item.lowestPriceLkr)}`
                              : ""}
                        </span>
                        <ArrowUpRight size={13} aria-hidden />
                      </Link>
                    ))}
                  </div>
                )}
              </article>
            );
          })}
        </section>

        <section className="mkt-panel">
          <div className="mkt-section-head">
            <div>
              <p className="mkt-eyebrow">Transparency</p>
              <h2 className="mkt-section-title" style={{ marginTop: "4px" }}>
                How we verify Sri Lankan store prices
              </h2>
            </div>
            <Link href="/marketplace/methodology" className="btn btn--secondary">
              Read price methodology
            </Link>
          </div>
          <p style={{ margin: 0, fontSize: "14px", lineHeight: 1.55, color: "var(--muted)" }}>
            Verified offers link directly to exact retailer product pages with recorded check dates.
            Unverified rows are clearly marked as retailer search links until confirmed.
          </p>
        </section>
      </div>
    </AccountShell>
  );
}
