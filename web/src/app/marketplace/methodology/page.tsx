import type { Metadata } from "next";
import { ArrowLeft, CheckCircle2, Clock, ExternalLink, ShieldCheck } from "lucide-react";
import Link from "next/link";
import AccountShell from "@/components/AccountShell";
import { getOptionalAuthenticatedContext } from "@/lib/auth/session";
import { getMarketplaceCatalog } from "@/lib/marketplace/queries";
import { SITE_URL } from "@/lib/seo";
import "@/styles/marketplace.css";

const PAGE_TITLE = "Price Comparison Methodology | UniMe Marketplace";
const PAGE_DESCRIPTION =
  "How UniMe verifies Sri Lankan electronics and computer store listings, matches exact SKUs, timestamps observations, and handles unverified sources.";

export const metadata: Metadata = {
  title: PAGE_TITLE,
  description: PAGE_DESCRIPTION,
  alternates: {
    canonical: "/marketplace/methodology",
  },
  openGraph: {
    title: PAGE_TITLE,
    description: PAGE_DESCRIPTION,
    url: "/marketplace/methodology",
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

export default async function MarketplaceMethodologyPage() {
  const [authCtx, catalog] = await Promise.all([
    getOptionalAuthenticatedContext().catch(() => null),
    getMarketplaceCatalog(),
  ]);

  const profile = authCtx?.profile;
  const pageUrl = `${SITE_URL}/marketplace/methodology`;

  const schema = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "WebPage",
        "@id": `${pageUrl}#webpage`,
        name: "UniMe Tech Marketplace Price Comparison Methodology",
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
            name: "Price Methodology",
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
          <span style={{ color: "var(--ink)", fontWeight: 500 }}>Price Methodology</span>
        </nav>

        <section className="mkt-hero">
          <p className="mkt-eyebrow">UniMe Marketplace · Provenance &amp; Verification</p>
          <h1 className="mkt-hero__title">How UniMe tracks and verifies Sri Lankan tech prices</h1>
          <p className="mkt-hero__lead">
            UniMe is an independent price comparison catalog for Sri Lankan university students.
            Purchase, payment, warranty, and delivery always happen directly with the named retailer.
          </p>
        </section>

        <div className="mkt-detail-grid">
          <section className="mkt-panel">
            <h2 className="mkt-section-title">1. Exact variant matching vs. unverified links</h2>
            <p style={{ margin: 0, fontSize: "14.5px", lineHeight: 1.6, color: "var(--muted)" }}>
              Each verified offer on UniMe represents a recorded observation of one exact retailer
              product page and hardware variant (for example, pin count, USB bridge chip such as
              CP2102 vs. CH340G, capacity, or DDR generation).
            </p>
            <ul
              style={{
                margin: 0,
                paddingLeft: "18px",
                display: "flex",
                flexDirection: "column",
                gap: "10px",
                fontSize: "14px",
                lineHeight: 1.55,
                color: "var(--ink)",
                listStyle: "disc",
              }}
            >
              <li>
                <strong>Verified listing:</strong> Links directly to the exact retailer SKU page,
                displays the observed LKR price, stock status, and absolute checked date, and counts
                toward the item&apos;s verified lowest price and Product structured data.
              </li>
              <li>
                <strong>Unverified search:</strong> If a store blocks automated checks or its exact
                SKU URL is pending verification, UniMe labels the row{" "}
                <em>Unverified search</em> with a Google site-search link (<em>Find on store</em>)
                and excludes it from verified lowest-price claims and Offer schema markup.
              </li>
              <li>
                <strong>Stale observation:</strong> Verified rows older than 30 days are marked{" "}
                <em>Stale observation</em> and excluded from live Offer markup until rechecked.
              </li>
            </ul>

            <h2 className="mkt-section-title" style={{ marginTop: "8px" }}>
              2. Check timestamps &amp; LKR pricing rules
            </h2>
            <p style={{ margin: 0, fontSize: "14.5px", lineHeight: 1.6, color: "var(--muted)" }}>
              Every table row shows the absolute date (Asia/Colombo) when that store entry was last
              checked. Prices are recorded in Sri Lankan Rupees (LKR) excluding island-wide courier
              charges unless stated on the store page. Always confirm live price, stock, and
              warranty terms on the retailer listing before ordering.
            </p>

            <h2 className="mkt-section-title" style={{ marginTop: "8px" }}>
              3. Reporting an outdated price or mismatched variant
            </h2>
            <p style={{ margin: 0, fontSize: "14.5px", lineHeight: 1.6, color: "var(--muted)" }}>
              Spotted a broken SKU link, stock change, or variant mismatch? Open an issue on our
              public GitHub repository or share the exact retailer URL through the campus feedback
              form so we can re-verify and update the row.
            </p>
            <div style={{ display: "flex", flexWrap: "wrap", gap: "10px" }}>
              <a
                className="btn btn--primary"
                href="https://github.com/anjanadulan/UniMe/issues"
                target="_blank"
                rel="noopener noreferrer"
              >
                Report a price issue on GitHub
              </a>
              <Link className="btn btn--secondary" href="/marketplace">
                Back to Marketplace
              </Link>
            </div>
          </section>

          <aside style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
            <div className="mkt-panel">
              <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                <CheckCircle2 size={17} style={{ color: "var(--action)" }} aria-hidden />
                <p className="mkt-eyebrow">Tracked Sri Lankan Stores ({catalog.vendors.length})</p>
              </div>
              <ul
                style={{
                  margin: 0,
                  padding: 0,
                  listStyle: "none",
                  display: "flex",
                  flexDirection: "column",
                  gap: "10px",
                }}
              >
                {catalog.vendors.map((vendor) => (
                  <li
                    key={vendor.id}
                    style={{
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "space-between",
                      gap: "10px",
                      paddingBottom: "8px",
                      borderBottom: "1px solid var(--line)",
                      fontSize: "13.5px",
                    }}
                  >
                    <div>
                      <div style={{ fontWeight: 600, color: "var(--ink)" }}>{vendor.name}</div>
                      <div style={{ fontSize: "12px", color: "var(--muted)" }}>{vendor.city}</div>
                    </div>
                    <a
                      href={vendor.websiteUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="mkt-badge"
                      style={{ textDecoration: "none", color: "var(--ink)" }}
                    >
                      Site <ExternalLink size={11} aria-hidden />
                    </a>
                  </li>
                ))}
              </ul>
            </div>

            <div className="mkt-panel">
              <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                <Clock size={17} style={{ color: "var(--action)" }} aria-hidden />
                <p className="mkt-eyebrow">Verification Pilot</p>
              </div>
              <p style={{ margin: 0, fontSize: "13.5px", lineHeight: 1.55, color: "var(--muted)" }}>
                We are rolling out exact-SKU verification batch by batch, starting with high-demand
                student items like the{" "}
                <Link
                  href="/marketplace/item/esp32-devkit-v1-30pin"
                  style={{ color: "var(--action)", fontWeight: 600, textDecoration: "underline" }}
                >
                  ESP32 DevKit V1 30-Pin
                </Link>{" "}
                and{" "}
                <Link
                  href="/marketplace/item/arduino-uno-r3-ch340"
                  style={{ color: "var(--action)", fontWeight: 600, textDecoration: "underline" }}
                >
                  Arduino Uno R3 CH340G
                </Link>
                .
              </p>
              <Link
                href="/marketplace/guides"
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "6px",
                  fontSize: "13px",
                  fontWeight: 600,
                  color: "var(--action)",
                  textDecoration: "none",
                }}
              >
                <ShieldCheck size={15} aria-hidden />
                <span>Read compatibility &amp; buying guides →</span>
              </Link>
            </div>
          </aside>
        </div>
      </div>
    </AccountShell>
  );
}
