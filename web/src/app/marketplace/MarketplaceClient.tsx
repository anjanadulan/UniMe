"use client";

import { ArrowRight, Search } from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";
import MarketplaceNav, { CategoryGlyph } from "@/components/marketplace/MarketplaceNav";
import ProductCard from "@/components/marketplace/ProductCard";
import type {
  MarketplaceCategoryDTO,
  MarketplaceProductDTO,
  MarketplaceVendorDTO,
} from "@/lib/marketplace/queries";

type MarketplaceHubProps = {
  categories: MarketplaceCategoryDTO[];
  vendors: MarketplaceVendorDTO[];
  products: MarketplaceProductDTO[];
  totalOffersCount?: number;
};

export default function MarketplaceClient({
  categories,
  vendors,
  products,
  totalOffersCount,
}: MarketplaceHubProps) {
  const [query, setQuery] = useState("");

  const totalOffers = useMemo(
    () => totalOffersCount ?? products.reduce((sum, p) => sum + p.offers.length, 0),
    [products, totalOffersCount]
  );

  const popularProducts = useMemo(
    () => products.filter((p) => p.isPopular).slice(0, 8),
    [products]
  );

  const searchResults = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return null;
    return products.filter((product) => {
      const hay = [
        product.name,
        product.brand ?? "",
        product.shortSpecs,
        product.categoryName,
        ...product.tags,
        ...product.offers.map((o) => o.vendorName),
      ]
        .join(" ")
        .toLowerCase();
      return hay.includes(q);
    });
  }, [query, products]);

  return (
    <div className="mkt-wrap">
      <section className="mkt-hero">
        <div className="mkt-hero__top">
          <p className="mkt-eyebrow">UniMe Tech Marketplace · Sri Lanka</p>
          <div className="mkt-stats">
            <span className="mkt-stat-pill">{products.length} tracked items</span>
            <span className="mkt-stat-pill">{vendors.length} local stores</span>
            <span className="mkt-stat-pill">{totalOffers} store prices</span>
          </div>
        </div>
        <h1 className="mkt-hero__title">Compare Sri Lankan tech prices by category</h1>
        <p className="mkt-hero__lead">
          Pick a category below to compare IoT components, laptop upgrades, and lab gear across
          Tronic.lk, Duino.lk, Alphatronic, Nanotek, Barclays, and Sense.lk—or explore Campus Buy
          &amp; Sell.
        </p>

        <div style={{ position: "relative", maxWidth: "560px", marginTop: "4px" }}>
          <Search
            size={16}
            aria-hidden
            style={{
              position: "absolute",
              left: "14px",
              top: "50%",
              transform: "translateY(-50%)",
              color: "var(--muted)",
              pointerEvents: "none",
            }}
          />
          <input
            type="search"
            enterKeyHint="search"
            className="mkt-input"
            style={{ paddingLeft: "40px" }}
            placeholder="Search marketplace (ESP32, SSD, Arduino...)"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            aria-label="Search all marketplace items"
          />
        </div>
      </section>

      <MarketplaceNav
        categories={categories}
        activeSlug="hub"
        totalCount={products.length}
      />

      {searchResults !== null ? (
        <section style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
          <div className="mkt-section-head">
            <h2 className="mkt-section-title">
              Search results ({searchResults.length})
            </h2>
            <button
              type="button"
              className="mkt-chip"
              onClick={() => setQuery("")}
            >
              Clear search
            </button>
          </div>

          {searchResults.length === 0 ? (
            <div className="mkt-empty">
              <p style={{ margin: "0 0 6px", fontWeight: 600, color: "var(--ink)" }}>
                No items matched &ldquo;{query}&rdquo;
              </p>
              <p style={{ margin: 0, fontSize: "14px" }}>
                Try another keyword or browse one of the category pages below.
              </p>
            </div>
          ) : (
            <div className="mkt-grid">
              {searchResults.map((product, index) => (
                <ProductCard key={product.id} product={product} priority={index === 0} />
              ))}
            </div>
          )}
        </section>
      ) : (
        <>
          <section style={{ display: "flex", flexDirection: "column", gap: "14px" }}>
            <div className="mkt-section-head">
              <h2 className="mkt-section-title">Browse Categories</h2>
            </div>

            <div className="mkt-cat-grid">
              {categories.map((cat) => (
                <Link
                  key={cat.id}
                  href={`/marketplace/${cat.slug}`}
                  className="mkt-cat-card"
                >
                  <div className="mkt-cat-card__top">
                    <span className="mkt-cat-icon">
                      <CategoryGlyph slug={cat.slug} size={22} />
                    </span>
                    <span
                      className={`mkt-badge ${
                        cat.kind === "p2p" ? "mkt-badge--accent" : ""
                      }`}
                    >
                      {cat.kind === "p2p"
                        ? "Coming in v1.1"
                        : `${cat.productCount} tracked items`}
                    </span>
                  </div>

                  <h3 className="mkt-cat-card__title">{cat.name}</h3>
                  <p className="mkt-cat-card__desc">{cat.description}</p>

                  <div className="mkt-cat-card__foot">
                    <span>
                      {cat.kind === "p2p" ? "See campus rules & preview" : `Open ${cat.shortName}`}
                    </span>
                    <ArrowRight size={16} aria-hidden />
                  </div>
                </Link>
              ))}
            </div>
          </section>

          <section style={{ display: "flex", flexDirection: "column", gap: "14px" }}>
            <div className="mkt-section-head">
              <h2 className="mkt-section-title">Popular With Students Right Now</h2>
              <span style={{ fontSize: "13px", color: "var(--muted)" }}>
                Lowest LKR prices across {vendors.length} Sri Lankan stores
              </span>
            </div>

            <div className="mkt-grid">
              {popularProducts.map((product, index) => (
                <ProductCard key={product.id} product={product} priority={index === 0} />
              ))}
            </div>
          </section>

          <section className="mkt-panel" aria-label="Buying guides and price methodology">
            <div className="mkt-section-head">
              <div>
                <p className="mkt-eyebrow">Guides &amp; Provenance</p>
                <h2 className="mkt-section-title" style={{ marginTop: "4px" }}>
                  Hardware guides and how we verify store prices
                </h2>
              </div>
              <div style={{ display: "flex", flexWrap: "wrap", gap: "8px" }}>
                <Link href="/marketplace/guides" className="account-nav-link">
                  Compatibility guides →
                </Link>
                <Link href="/marketplace/methodology" className="account-nav-link">
                  Price methodology →
                </Link>
              </div>
            </div>
            <p style={{ margin: 0, fontSize: "14px", lineHeight: 1.55, color: "var(--muted)" }}>
              Compare{" "}
              <Link
                href="/marketplace/item/esp32-devkit-v1-30pin"
                style={{ color: "var(--action)", fontWeight: 600, textDecoration: "underline" }}
              >
                ESP32 DevKit V1 30-Pin
              </Link>
              ,{" "}
              <Link
                href="/marketplace/item/arduino-uno-r3-ch340"
                style={{ color: "var(--action)", fontWeight: 600, textDecoration: "underline" }}
              >
                Arduino Uno R3 CH340G
              </Link>
              , and{" "}
              <Link
                href="/marketplace/item/kingston-nv2-500gb-nvme"
                style={{ color: "var(--action)", fontWeight: 600, textDecoration: "underline" }}
              >
                Kingston NV2 500GB NVMe SSD
              </Link>{" "}
              prices with transparent verification labels and check dates.
            </p>
          </section>
        </>
      )}
    </div>
  );
}
