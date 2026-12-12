import type { Metadata } from "next";
import { ArrowLeft, BookOpen, ExternalLink, Info, ShieldCheck, Store } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";
import AccountShell from "@/components/AccountShell";
import ProductCard, { ProductVisual } from "@/components/marketplace/ProductCard";
import { getOptionalAuthenticatedContext } from "@/lib/auth/session";
import { PRODUCT_COMPATIBILITY_NOTES } from "@/lib/marketplace/guides";
import {
  buildRetailerSearchFallbackUrl,
  formatAbsoluteCheckedDate,
  formatLkr,
  getCatalogProductBySlug,
} from "@/lib/marketplace/queries";
import { SITE_URL, buildProductDescription, buildProductTitle } from "@/lib/seo";
import "@/styles/marketplace.css";

export const dynamic = "force-dynamic";

type PageProps = {
  params: Promise<{ slug: string }>;
};

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { slug } = await params;
  const { product } = await getCatalogProductBySlug(slug);
  if (!product) {
    return {
      title: "Item Not Found | UniMe",
      robots: { index: false, follow: false },
    };
  }
  const title = buildProductTitle(product.name, product.slug);
  const description = buildProductDescription({
    name: product.name,
    slug: product.slug,
    categoryShortName: product.categoryShortName,
  });
  const itemPath = `/marketplace/item/${product.slug}`;
  const ogImage = product.imageUrl || "/share.png";

  return {
    title,
    description,
    alternates: { canonical: itemPath },
    openGraph: {
      title,
      description,
      url: itemPath,
      siteName: "UniMe",
      type: "website",
      locale: "en_LK",
      images: [{ url: ogImage, alt: product.name }],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: [ogImage],
    },
  };
}

export default async function MarketplaceItemPage({ params }: PageProps) {
  const [{ slug }, authCtx] = await Promise.all([
    params,
    getOptionalAuthenticatedContext().catch(() => null),
  ]);

  const { product, related } = await getCatalogProductBySlug(slug);
  if (!product) {
    notFound();
  }

  const profile = authCtx?.profile;
  const verifiedOffers = product.offers.filter((o) => o.verificationState === "verified");
  const bestVerifiedOfferId =
    verifiedOffers.find((o) => o.inStock)?.id ?? verifiedOffers[0]?.id ?? null;
  const compatibility = PRODUCT_COMPATIBILITY_NOTES[product.slug] ?? null;

  const itemUrl = `${SITE_URL}/marketplace/item/${product.slug}`;
  const productNode: Record<string, unknown> = {
    "@type": "Product",
    "@id": `${itemUrl}#product`,
    name: product.name,
    description: product.shortSpecs,
    url: itemUrl,
    category: product.categoryName,
  };
  if (product.imageUrl) {
    productNode.image = [product.imageUrl];
  }
  if (product.brand) {
    productNode.brand = {
      "@type": "Brand",
      name: product.brand,
    };
  }

  // Only emit structured offers from verified exact-listing observations.
  if (verifiedOffers.length > 0 && product.verifiedLowestPriceLkr !== null) {
    productNode.offers = {
      "@type": "AggregateOffer",
      priceCurrency: "LKR",
      lowPrice: product.verifiedLowestPriceLkr,
      highPrice: product.verifiedHighestPriceLkr ?? product.verifiedLowestPriceLkr,
      offerCount: verifiedOffers.length,
      availability:
        product.verifiedInStockCount > 0
          ? "https://schema.org/InStock"
          : "https://schema.org/OutOfStock",
      offers: verifiedOffers.map((offer) => ({
        "@type": "Offer",
        url: offer.productUrl,
        priceCurrency: "LKR",
        price: offer.priceLkr,
        availability: offer.inStock
          ? "https://schema.org/InStock"
          : "https://schema.org/OutOfStock",
        itemCondition: "https://schema.org/NewCondition",
        seller: {
          "@type": "Organization",
          name: offer.vendorName,
        },
      })),
    };
  }

  const itemSchema = {
    "@context": "https://schema.org",
    "@graph": [
      productNode,
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          {
            "@type": "ListItem",
            position: 1,
            name: "Home",
            item: `${SITE_URL}/`,
          },
          {
            "@type": "ListItem",
            position: 2,
            name: "Marketplace",
            item: `${SITE_URL}/marketplace`,
          },
          {
            "@type": "ListItem",
            position: 3,
            name: product.categoryName,
            item: `${SITE_URL}/marketplace/${product.categorySlug}`,
          },
          {
            "@type": "ListItem",
            position: 4,
            name: product.name,
            item: itemUrl,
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
        dangerouslySetInnerHTML={{ __html: JSON.stringify(itemSchema) }}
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
          <Link href={`/marketplace/${product.categorySlug}`}>{product.categoryShortName}</Link>
          <span aria-hidden>/</span>
          <span style={{ color: "var(--ink)", fontWeight: 500 }}>{product.name}</span>
        </nav>

        <div className="mkt-detail-grid">
          <section className="mkt-panel">
            <ProductVisual product={product} large />

            <div style={{ display: "flex", flexWrap: "wrap", gap: "8px" }}>
              <Link
                href={`/marketplace/${product.categorySlug}`}
                className="mkt-badge"
                style={{ textDecoration: "none" }}
              >
                {product.categoryName}
              </Link>
              {product.brand && <span className="mkt-badge">{product.brand}</span>}
            </div>

            <h1 className="mkt-hero__title" style={{ fontSize: "clamp(1.4rem, 2.5vw, 1.95rem)" }}>
              {product.name}
            </h1>
            <p className="mkt-hero__lead">{product.shortSpecs}</p>

            {product.tags.length > 0 && (
              <div className="mkt-tags">
                {product.tags.map((tag) => (
                  <span key={tag} className="mkt-badge">
                    #{tag}
                  </span>
                ))}
              </div>
            )}

            <div
              className="mkt-table-wrap"
              role="region"
              aria-label={`Store price comparison for ${product.name}`}
              tabIndex={0}
            >
              <table className="mkt-table">
                <thead>
                  <tr>
                    <th>Store</th>
                    <th>Price (LKR)</th>
                    <th>Status</th>
                    <th>Checked</th>
                    <th></th>
                  </tr>
                </thead>
                <tbody>
                  {product.offers.map((offer) => {
                    const isVerified = offer.verificationState === "verified";
                    const isStale = offer.verificationState === "stale";
                    const isBest = isVerified && offer.id === bestVerifiedOfferId && offer.inStock;
                    return (
                      <tr key={offer.id}>
                        <td>
                          <div style={{ fontWeight: 600, color: "var(--ink)" }}>
                            {offer.vendorName}
                          </div>
                          <div style={{ fontSize: "12px", color: "var(--muted)" }}>
                            {offer.vendorCity}
                          </div>
                        </td>
                        <td>
                          <div style={{ fontWeight: 700, fontVariantNumeric: "tabular-nums" }}>
                            {isVerified || isStale
                              ? formatLkr(offer.priceLkr)
                              : `~${formatLkr(offer.priceLkr)}`}
                          </div>
                          {isBest ? (
                            <span className="mkt-badge mkt-badge--ok" style={{ marginTop: "4px" }}>
                              Lowest verified
                            </span>
                          ) : !isVerified ? (
                            <span className="mkt-badge" style={{ marginTop: "4px" }}>
                              {isStale ? "Needs recheck" : "Unverified snapshot"}
                            </span>
                          ) : null}
                        </td>
                        <td>
                          {offer.inStock === null ? (
                            <span className="mkt-badge mkt-badge--warn">Stock unknown</span>
                          ) : isVerified ? (
                            <span
                              className={`mkt-badge ${
                                offer.inStock ? "mkt-badge--ok" : "mkt-badge--warn"
                              }`}
                            >
                              {offer.inStock ? "In stock · Verified" : "Out of stock · Verified"}
                            </span>
                          ) : isStale ? (
                            <span className="mkt-badge mkt-badge--warn">Stale observation</span>
                          ) : (
                            <span className="mkt-badge mkt-badge--warn">Unverified search</span>
                          )}
                        </td>
                        <td style={{ fontSize: "12.5px", color: "var(--muted)" }}>
                          <time dateTime={offer.lastCheckedAt}>
                            {formatAbsoluteCheckedDate(offer.lastCheckedAt)}
                          </time>
                        </td>
                        <td>
                          <a
                            className="account-nav-link"
                            href={
                              offer.isExactListing
                                ? offer.productUrl
                                : buildRetailerSearchFallbackUrl(
                                    offer.vendorWebsite,
                                    product.name
                                  )
                            }
                            target="_blank"
                            rel={
                              offer.isExactListing
                                ? "noopener noreferrer"
                                : "noopener noreferrer nofollow"
                            }
                            style={{ gap: "6px", minHeight: "34px", fontSize: "13px" }}
                          >
                            {offer.isExactListing
                              ? "Visit store"
                              : `Find on ${offer.vendorName}`}
                            <ExternalLink size={13} aria-hidden />
                          </a>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <p style={{ margin: 0, fontSize: "12.5px", color: "var(--muted)", lineHeight: 1.55 }}>
              {product.hasVerifiedOffers
                ? "The table shows the last recorded price and stock for each exact product listing. Open the retailer listing to confirm the current price, stock and delivery fees."
                : "Rows labeled Unverified search use a Google site-search link for that retailer while exact SKU URLs are being verified, and are excluded from structured price markup. Open the listing to confirm current price, stock and delivery fees."}{" "}
              <Link
                href="/marketplace/methodology"
                style={{ color: "var(--action)", fontWeight: 600, textDecoration: "underline" }}
              >
                Read our price methodology
              </Link>
              .
            </p>
          </section>

          <aside style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
            <div className="mkt-panel">
              <p className="mkt-eyebrow">
                {product.hasVerifiedOffers
                  ? "Lowest verified listing"
                  : "Indicative snapshot (unverified)"}
              </p>
              <div className="mkt-price-main">
                {product.hasVerifiedOffers && product.verifiedLowestPriceLkr !== null
                  ? formatLkr(product.verifiedLowestPriceLkr)
                  : product.lowestPriceLkr !== null
                    ? `~${formatLkr(product.lowestPriceLkr)}`
                    : "Unverified"}
              </div>
              <p style={{ margin: 0, fontSize: "13.5px", color: "var(--muted)", lineHeight: 1.5 }}>
                {product.hasVerifiedOffers ? (
                  <>
                    {product.verifiedInStockCount} of {product.verifiedOfferCount} verified exact
                    store {product.verifiedOfferCount === 1 ? "listing" : "listings"} in stock (
                    {product.offers.length} total tracked{" "}
                    {product.offers.length === 1 ? "store" : "stores"}).
                    {product.verifiedSavingsLkr >= 100
                      ? ` Verified store spread up to ${formatLkr(product.verifiedSavingsLkr)}.`
                      : ""}
                  </>
                ) : (
                  <>
                    {product.offers.length} Sri Lankan{" "}
                    {product.offers.length === 1 ? "store is" : "stores are"} listed via store
                    search links. Exact product URLs and live prices are pending verification.
                  </>
                )}
              </p>
              <Link
                href="/marketplace/methodology"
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
                <Info size={15} aria-hidden />
                <span>How UniMe checks prices →</span>
              </Link>
            </div>

            <div className="mkt-panel">
              <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                <Store size={17} style={{ color: "var(--action)" }} aria-hidden />
                <p className="mkt-eyebrow">Used on Campus · Planned v1.1</p>
              </div>
              <p style={{ margin: 0, fontSize: "13.5px", lineHeight: 1.5, color: "var(--muted)" }}>
                Campus Buy &amp; Sell is planned for v1.1 so verified students can list used{" "}
                <strong>{product.name}</strong> with campus handoff and member-only WhatsApp
                contact.
              </p>
              <Link
                href="/marketplace/campus-p2p"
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
                <span>See Campus Buy &amp; Sell preview →</span>
              </Link>
            </div>
          </aside>
        </div>

        {compatibility && (
          <section className="mkt-panel" aria-labelledby="compatibility-heading">
            <div className="mkt-section-head">
              <div>
                <p className="mkt-eyebrow">Compatibility &amp; Buyer Notes</p>
                <h2
                  id="compatibility-heading"
                  className="mkt-section-title"
                  style={{ marginTop: "4px" }}
                >
                  What to check before buying {product.name}
                </h2>
              </div>
              <Link
                href={`/marketplace/guides/${compatibility.guideSlug}`}
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "6px",
                  fontSize: "13.5px",
                  fontWeight: 600,
                  color: "var(--action)",
                  textDecoration: "none",
                }}
              >
                <BookOpen size={15} aria-hidden />
                <span>{compatibility.guideTitle} →</span>
              </Link>
            </div>

            <p style={{ margin: 0, fontSize: "14.5px", lineHeight: 1.6, color: "var(--muted)" }}>
              {compatibility.summary}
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
              {compatibility.keyChecks.map((check) => (
                <li key={check}>{check}</li>
              ))}
            </ul>

            {compatibility.recommendedPairings.length > 0 && (
              <div style={{ display: "flex", flexDirection: "column", gap: "8px", paddingTop: "4px" }}>
                <p className="mkt-eyebrow">Compatible parts &amp; alternatives on UniMe</p>
                <div style={{ display: "flex", flexWrap: "wrap", gap: "8px" }}>
                  {compatibility.recommendedPairings.map((pairing) => (
                    <Link
                      key={pairing.slug}
                      href={`/marketplace/item/${pairing.slug}`}
                      className="mkt-badge"
                      style={{
                        textDecoration: "none",
                        padding: "6px 12px",
                        color: "var(--ink)",
                      }}
                      title={pairing.reason}
                    >
                      <strong>{pairing.label}</strong>
                      <span style={{ color: "var(--muted)", fontWeight: 400 }}>
                        · {pairing.reason}
                      </span>
                    </Link>
                  ))}
                </div>
              </div>
            )}
          </section>
        )}

        {related.length > 0 && (
          <section style={{ display: "flex", flexDirection: "column", gap: "14px" }}>
            <div className="mkt-section-head">
              <h2 className="mkt-section-title">More in {product.categoryName}</h2>
              <Link
                href={`/marketplace/${product.categorySlug}`}
                style={{
                  fontSize: "13.5px",
                  fontWeight: 600,
                  color: "var(--action)",
                  textDecoration: "none",
                }}
              >
                View all in {product.categoryShortName} →
              </Link>
            </div>
            <div className="mkt-grid">
              {related.map((item) => (
                <ProductCard key={item.id} product={item} />
              ))}
            </div>
          </section>
        )}
      </div>
    </AccountShell>
  );
}
