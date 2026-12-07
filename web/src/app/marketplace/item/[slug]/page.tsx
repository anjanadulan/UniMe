import type { Metadata } from "next";
import { ArrowLeft, ExternalLink, ShieldCheck, Store } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";
import AccountShell from "@/components/AccountShell";
import ProductCard, { ProductVisual } from "@/components/marketplace/ProductCard";
import { getOptionalAuthenticatedContext } from "@/lib/auth/session";
import {
  formatLkr,
  formatRelativeChecked,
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
  const title = buildProductTitle(product.name);
  const description = buildProductDescription({
    name: product.name,
    shortSpecs: product.shortSpecs,
    offerCount: product.offers.length,
    lowestPriceLkr: product.lowestPriceLkr,
    formattedLowest: product.lowestPriceLkr !== null ? formatLkr(product.lowestPriceLkr) : null,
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
  const bestOfferId = product.offers.find((o) => o.inStock)?.id ?? product.offers[0]?.id;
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
  if (product.offers.length > 0 && product.lowestPriceLkr !== null) {
    productNode.offers = {
      "@type": "AggregateOffer",
      priceCurrency: "LKR",
      lowPrice: product.lowestPriceLkr,
      highPrice: product.highestPriceLkr ?? product.lowestPriceLkr,
      offerCount: product.offers.length,
      availability:
        product.inStockCount > 0 ? "https://schema.org/InStock" : "https://schema.org/OutOfStock",
      offers: product.offers.map((offer) => ({
        "@type": "Offer",
        url: offer.productUrl,
        priceCurrency: "LKR",
        price: offer.priceLkr,
        availability: offer.inStock ? "https://schema.org/InStock" : "https://schema.org/OutOfStock",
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
              <Link href={`/marketplace/${product.categorySlug}`} className="mkt-badge" style={{ textDecoration: "none" }}>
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

            <div className="mkt-table-wrap">
              <table className="mkt-table">
                <thead>
                  <tr>
                    <th>Store</th>
                    <th>Price (LKR)</th>
                    <th>Availability</th>
                    <th>Checked</th>
                    <th></th>
                  </tr>
                </thead>
                <tbody>
                  {product.offers.map((offer) => {
                    const isBest = offer.id === bestOfferId && offer.inStock;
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
                            {formatLkr(offer.priceLkr)}
                          </div>
                          {isBest && (
                            <span className="mkt-badge mkt-badge--ok" style={{ marginTop: "4px" }}>
                              Lowest price
                            </span>
                          )}
                        </td>
                        <td>
                          <span
                            className={`mkt-badge ${
                              offer.inStock ? "mkt-badge--ok" : "mkt-badge--warn"
                            }`}
                          >
                            {offer.inStock ? "In stock" : "Out of stock"}
                          </span>
                        </td>
                        <td style={{ fontSize: "12.5px", color: "var(--muted)" }}>
                          {formatRelativeChecked(offer.lastCheckedAt)}
                        </td>
                        <td>
                          <a
                            className="account-nav-link"
                            href={offer.productUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            style={{ gap: "6px", minHeight: "34px", fontSize: "13px" }}
                          >
                            Visit store
                            <ExternalLink size={13} aria-hidden />
                          </a>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <p style={{ margin: 0, fontSize: "12.5px", color: "var(--muted)" }}>
              Prices are indicative LKR snapshots tracked from Sri Lankan stores. Always confirm
              final stock and delivery fees on the store page before ordering.
            </p>
          </section>

          <aside style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
            <div className="mkt-panel">
              <p className="mkt-eyebrow">Lowest tracked price</p>
              <div className="mkt-price-main">
                {product.lowestPriceLkr !== null ? formatLkr(product.lowestPriceLkr) : "N/A"}
              </div>
              <p style={{ margin: 0, fontSize: "13.5px", color: "var(--muted)" }}>
                {product.inStockCount} of {product.offers.length} tracked stores currently show this
                item in stock.
                {product.savingsLkr >= 100
                  ? ` Comparing stores saves up to ${formatLkr(product.savingsLkr)}.`
                  : ""}
              </p>
            </div>

            <div className="mkt-panel">
              <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                <Store size={17} style={{ color: "var(--action)" }} aria-hidden />
                <p className="mkt-eyebrow">Used on Campus · v1.1</p>
              </div>
              <p style={{ margin: 0, fontSize: "13.5px", lineHeight: 1.5, color: "var(--muted)" }}>
                In v1.1, verified students will be able to list used{" "}
                <strong>{product.name}</strong> right here with campus handoff and WhatsApp contact
                for signed-in members.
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
                <span>See Campus P2P rules →</span>
              </Link>
            </div>
          </aside>
        </div>

        {related.length > 0 && (
          <section style={{ display: "flex", flexDirection: "column", gap: "14px" }}>
            <div className="mkt-section-head">
              <h2 className="mkt-section-title">More in {product.categoryName}</h2>
              <Link
                href={`/marketplace/${product.categorySlug}`}
                style={{ fontSize: "13.5px", fontWeight: 600, color: "var(--action)", textDecoration: "none" }}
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
