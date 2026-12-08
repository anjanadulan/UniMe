import type { Metadata } from "next";
import { ArrowLeft, ArrowUpRight, BookOpen } from "lucide-react";
import Link from "next/link";
import AccountShell from "@/components/AccountShell";
import { getOptionalAuthenticatedContext } from "@/lib/auth/session";
import { BUYING_GUIDES } from "@/lib/marketplace/guides";
import { formatLkr, getMarketplaceCatalog } from "@/lib/marketplace/queries";
import { SITE_URL } from "@/lib/seo";
import "@/styles/marketplace.css";

const PAGE_TITLE = "Hardware Compatibility & Buying Guides | UniMe";
const PAGE_DESCRIPTION =
  "Practical compatibility checklists for ESP32 DevKit V1, Arduino Uno R3 CH340G, and student laptop SSD and RAM upgrades in Sri Lanka.";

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
            Short hardware checklists before you order microcontrollers, sensor kits, NVMe SSDs, or
            laptop RAM from local Sri Lankan stores.
          </p>
          <div style={{ display: "flex", flexWrap: "wrap", gap: "8px", paddingTop: "4px" }}>
            {BUYING_GUIDES.map((guide) => (
              <a key={guide.id} href={`#${guide.id}`} className="mkt-tab">
                <BookOpen size={14} aria-hidden />
                <span>{guide.title.split(":")[0]}</span>
              </a>
            ))}
          </div>
        </section>

        {BUYING_GUIDES.map((guide) => {
          const items = guide.featuredSlugs
            .map((slug) => productBySlug.get(slug))
            .filter((item): item is NonNullable<typeof item> => Boolean(item));

          return (
            <article
              key={guide.id}
              id={guide.id}
              className="mkt-panel"
              style={{ scrollMarginTop: "calc(var(--nav) + 20px)" }}
            >
              <div className="mkt-section-head">
                <div>
                  <Link
                    href={`/marketplace/${guide.categorySlug}`}
                    className="mkt-eyebrow"
                    style={{ textDecoration: "none" }}
                  >
                    {guide.categoryLabel}
                  </Link>
                  <h2 className="mkt-section-title" style={{ marginTop: "4px", fontSize: "22px" }}>
                    {guide.title}
                  </h2>
                </div>
                <Link
                  href={`/marketplace/${guide.categorySlug}`}
                  style={{
                    fontSize: "13.5px",
                    fontWeight: 600,
                    color: "var(--action)",
                    textDecoration: "none",
                  }}
                >
                  Browse category →
                </Link>
              </div>

              <p style={{ margin: 0, fontSize: "14.5px", lineHeight: 1.6, color: "var(--muted)" }}>
                {guide.summary}
              </p>

              <ul
                style={{
                  margin: 0,
                  paddingLeft: "18px",
                  display: "flex",
                  flexDirection: "column",
                  gap: "8px",
                  fontSize: "14px",
                  lineHeight: 1.55,
                  color: "var(--ink)",
                  listStyle: "disc",
                }}
              >
                {guide.checklist.map((point) => (
                  <li key={point}>{point}</li>
                ))}
              </ul>

              {items.length > 0 && (
                <div style={{ display: "flex", flexDirection: "column", gap: "10px", paddingTop: "4px" }}>
                  <p className="mkt-eyebrow">Compare linked items on UniMe</p>
                  <div className="mkt-cat-grid">
                    {items.map((item) => (
                      <Link
                        key={item.id}
                        href={`/marketplace/item/${item.slug}`}
                        className="mkt-cat-card"
                        style={{ padding: "16px", gap: "8px" }}
                      >
                        <div className="mkt-cat-card__top">
                          <span className="mkt-badge">
                            {item.hasVerifiedOffers ? "Verified listing" : `${item.offers.length} stores`}
                          </span>
                          <span style={{ fontWeight: 700, fontSize: "14px", color: "var(--ink)" }}>
                            {item.hasVerifiedOffers && item.verifiedLowestPriceLkr !== null
                              ? formatLkr(item.verifiedLowestPriceLkr)
                              : item.lowestPriceLkr !== null
                                ? `~${formatLkr(item.lowestPriceLkr)}`
                                : "Compare"}
                          </span>
                        </div>
                        <h3 className="mkt-cat-card__title" style={{ fontSize: "15.5px" }}>
                          {item.name}
                        </h3>
                        <p className="mkt-cat-card__desc" style={{ fontSize: "12.5px" }}>
                          {item.shortSpecs}
                        </p>
                        <div className="mkt-cat-card__foot">
                          <span>Compare prices</span>
                          <ArrowUpRight size={15} aria-hidden />
                        </div>
                      </Link>
                    ))}
                  </div>
                </div>
              )}
            </article>
          );
        })}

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
