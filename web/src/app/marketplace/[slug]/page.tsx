import type { Metadata } from "next";
import { ArrowLeft, CheckCircle2, MessageCircle, ShieldCheck, Store } from "lucide-react";
import Link from "next/link";
import { notFound, permanentRedirect } from "next/navigation";
import AccountShell from "@/components/AccountShell";
import MarketplaceNav from "@/components/marketplace/MarketplaceNav";
import { getOptionalAuthenticatedContext } from "@/lib/auth/session";
import { getMarketplaceCatalog } from "@/lib/marketplace/queries";
import {
  SITE_URL,
  buildCategoryDescription,
  buildCategoryTitle,
} from "@/lib/seo";
import "@/styles/marketplace.css";
import CategoryClient from "./CategoryClient";

export const dynamic = "force-dynamic";

type PageProps = {
  params: Promise<{ slug: string }>;
};

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { slug } = await params;
  const catalog = await getMarketplaceCatalog();
  const category = catalog.categories.find((c) => c.slug === slug);
  if (!category) {
    return {
      title: "Tech Marketplace | UniMe",
      robots: { index: false, follow: false },
    };
  }
  const title = buildCategoryTitle(category);
  const description = buildCategoryDescription(category);
  const path = `/marketplace/${category.slug}`;

  return {
    title,
    description,
    alternates: { canonical: path },
    ...(category.kind === "p2p" ? { robots: { index: false, follow: true } } : {}),
    openGraph: {
      title,
      description,
      url: path,
      siteName: "UniMe",
      type: "website",
      locale: "en_LK",
      images: [
        {
          url: "/share.png",
          width: 1200,
          height: 630,
          alt: title,
        },
      ],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: ["/share.png"],
    },
  };
}

export default async function MarketplaceCategoryPage({ params }: PageProps) {
  const [{ slug }, authCtx, catalog] = await Promise.all([
    params,
    getOptionalAuthenticatedContext().catch(() => null),
    getMarketplaceCatalog(),
  ]);

  const category = catalog.categories.find((c) => c.slug === slug);

  // Backwards-compatible redirect if an old link points to /marketplace/<product-slug>
  if (!category) {
    const matchedProduct = catalog.products.find((p) => p.slug === slug);
    if (matchedProduct) {
      permanentRedirect(`/marketplace/item/${matchedProduct.slug}`);
    }
    notFound();
  }

  const profile = authCtx?.profile;
  const isSignedIn = Boolean(authCtx?.user);
  const isVerified = profile?.verificationStatus === "verified";
  const categoryProducts = catalog.products.filter((p) => p.categoryId === category.id);
  const categoryUrl = `${SITE_URL}/marketplace/${category.slug}`;
  const categorySchema =
    category.kind !== "p2p"
      ? {
          "@context": "https://schema.org",
          "@graph": [
            {
              "@type": "CollectionPage",
              "@id": `${categoryUrl}#collection`,
              name: category.name,
              description: category.description,
              url: categoryUrl,
              numberOfItems: categoryProducts.length,
              isPartOf: { "@id": `${SITE_URL}/#website` },
            },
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
                  name: category.name,
                  item: categoryUrl,
                },
              ],
            },
          ],
        }
      : null;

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
      {categorySchema && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(categorySchema) }}
        />
      )}
      <div className="mkt-wrap">
        <nav className="mkt-breadcrumb" aria-label="Breadcrumb">
          <Link
            href="/marketplace"
            style={{ display: "inline-flex", alignItems: "center", gap: "5px" }}
          >
            <ArrowLeft size={14} aria-hidden />
            Marketplace Overview
          </Link>
          <span aria-hidden>/</span>
          <span style={{ color: "var(--ink)", fontWeight: 500 }}>{category.name}</span>
        </nav>

        <section className="mkt-hero">
          <div className="mkt-hero__top">
            <p className="mkt-eyebrow">UniMe Marketplace · Category</p>
            <span className="mkt-stat-pill">
              {category.kind === "p2p"
                ? "Launching in v1.1"
                : `${categoryProducts.length} items tracked`}
            </span>
          </div>
          <h1 className="mkt-hero__title">{category.name}</h1>
          <p className="mkt-hero__lead">{category.description}</p>
          {category.kind !== "p2p" && (
            <div style={{ display: "flex", flexWrap: "wrap", gap: "12px", fontSize: "13px" }}>
              <Link
                href="/marketplace/guides"
                style={{ color: "var(--action)", fontWeight: 600, textDecoration: "underline" }}
              >
                Read compatibility &amp; buying guides →
              </Link>
              <Link
                href="/marketplace/methodology"
                style={{ color: "var(--action)", fontWeight: 600, textDecoration: "underline" }}
              >
                How UniMe verifies prices →
              </Link>
            </div>
          )}
        </section>

        <MarketplaceNav
          categories={catalog.categories}
          activeSlug={category.slug}
          totalCount={catalog.products.length}
        />

        {category.kind === "p2p" ? (
          <section className="mkt-p2p-panel" aria-labelledby="p2p-heading">
            <div style={{ display: "flex", flexDirection: "column", gap: "14px" }}>
              <div>
                <span className="mkt-badge mkt-badge--accent">Launching next · v1.1</span>
              </div>
              <h2 id="p2p-heading" className="mkt-hero__title" style={{ fontSize: "1.65rem" }}>
                Campus Buy &amp; Sell for Verified Students
              </h2>
              <p className="mkt-hero__lead">
                A safer, campus-first alternative to Facebook Marketplace. Buy and sell used
                laptops, ESP32/Arduino kits, RAM, monitors, and calculators with students from your
                own university.
              </p>
              <div style={{ display: "flex", flexWrap: "wrap", gap: "10px", paddingTop: "6px" }}>
                {!isSignedIn ? (
                  <Link className="btn btn--primary" href="/login">
                    Sign in to prepare your account
                  </Link>
                ) : !isVerified ? (
                  <Link className="btn btn--primary" href="/settings/profile#verification-h">
                    Verify student ID for v1.1 posting
                  </Link>
                ) : (
                  <span
                    className="mkt-badge mkt-badge--ok"
                    style={{ padding: "8px 14px", fontSize: "13px" }}
                  >
                    <CheckCircle2 size={15} aria-hidden />
                    You are verified and ready to post on day 1
                  </span>
                )}
                <Link className="account-nav-link" href="/marketplace/electronics-iot">
                  Browse Electronics &amp; IoT prices
                </Link>
              </div>
            </div>

            <div className="mkt-p2p-rules">
              <p className="mkt-eyebrow">Built-in Campus Trust Rules</p>
              <div className="mkt-p2p-rule">
                <ShieldCheck size={18} style={{ color: "var(--action)", flexShrink: 0 }} aria-hidden />
                <span>
                  <strong>Verified students only to post:</strong> Every seller is verified via
                  university email or Student ID review—cutting out fake listings and scalpers.
                </span>
              </div>
              <div className="mkt-p2p-rule">
                <MessageCircle size={18} style={{ color: "var(--action)", flexShrink: 0 }} aria-hidden />
                <span>
                  <strong>WhatsApp contact for signed-in students:</strong> Seller WhatsApp numbers
                  stay hidden from public scrapers and unlock only for logged-in UniMe members.
                </span>
              </div>
              <div className="mkt-p2p-rule">
                <Store size={18} style={{ color: "var(--action)", flexShrink: 0 }} aria-hidden />
                <span>
                  <strong>Cross-linked with Store Prices:</strong> Viewing an ESP32 or NVMe SSD
                  shows both new store prices and cheaper used listings on your campus.
                </span>
              </div>
            </div>
          </section>
        ) : (
          <>
            <section aria-labelledby="cat-catalog-heading" style={{ display: "flex", flexDirection: "column", gap: "14px" }}>
              <div className="mkt-section-head">
                <h2 id="cat-catalog-heading" className="mkt-section-title">
                  Compare {category.shortName} Prices in Sri Lanka
                </h2>
                <span style={{ fontSize: "13px", color: "var(--muted)" }}>
                  {categoryProducts.length} student items tracked across local LKR retailers
                </span>
              </div>
              <CategoryClient
                category={category}
                products={categoryProducts}
                vendors={catalog.vendors}
              />
            </section>

            <section className="mkt-panel" aria-labelledby="cat-guides-heading">
              <div className="mkt-section-head">
                <div>
                  <p className="mkt-eyebrow">Buying Tips &amp; Verification</p>
                  <h2 id="cat-guides-heading" className="mkt-section-title" style={{ marginTop: "4px" }}>
                    Before ordering {category.shortName.toLowerCase()} from local stores
                  </h2>
                </div>
                <Link href="/marketplace/methodology" className="account-nav-link">
                  Price methodology →
                </Link>
              </div>
              <p style={{ margin: 0, fontSize: "14px", lineHeight: 1.6, color: "var(--muted)" }}>
                Always verify exact hardware variants (such as pin count, CP2102 vs. CH340 USB
                bridge, DDR4 vs. DDR5 generation, or included cables) on the retailer product page
                before checkout. Rows marked <em>Verified listing</em> link directly to the exact
                store SKU with a recorded check date; rows marked <em>Unverified search</em> open
                store search until exact links are confirmed.
              </p>
              <div style={{ display: "flex", flexWrap: "wrap", gap: "10px" }}>
                <Link href="/marketplace/guides/esp32-devkit-v1" className="mkt-badge" style={{ textDecoration: "none", padding: "6px 12px", color: "var(--ink)" }}>
                  ESP32 DevKit V1 30-Pin Guide →
                </Link>
                <Link href="/marketplace/guides/arduino-uno-r3-ch340" className="mkt-badge" style={{ textDecoration: "none", padding: "6px 12px", color: "var(--ink)" }}>
                  Arduino Uno R3 CH340G Guide →
                </Link>
                <Link href="/marketplace/guides/student-laptop-upgrade" className="mkt-badge" style={{ textDecoration: "none", padding: "6px 12px", color: "var(--ink)" }}>
                  Student Laptop SSD &amp; RAM Guide →
                </Link>
              </div>
            </section>
          </>
        )}
      </div>
    </AccountShell>
  );
}
