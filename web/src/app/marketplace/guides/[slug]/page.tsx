import type { Metadata } from "next";
import { ArrowLeft, ArrowUpRight, BookOpen, Calendar, CheckCircle2, User } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";
import AccountShell from "@/components/AccountShell";
import { getOptionalAuthenticatedContext } from "@/lib/auth/session";
import { BUYING_GUIDES, getBuyingGuideBySlug } from "@/lib/marketplace/guides";
import { formatLkr, getMarketplaceCatalog } from "@/lib/marketplace/queries";
import { SITE_URL } from "@/lib/seo";
import "@/styles/marketplace.css";

export const dynamic = "force-dynamic";

type PageProps = {
  params: Promise<{ slug: string }>;
};

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { slug } = await params;
  const guide = getBuyingGuideBySlug(slug);
  if (!guide) {
    return {
      title: "Guide Not Found | UniMe",
      robots: { index: false, follow: false },
    };
  }
  const path = `/marketplace/guides/${guide.slug}`;
  return {
    title: guide.metaTitle,
    description: guide.metaDescription,
    alternates: { canonical: path },
    openGraph: {
      title: guide.metaTitle,
      description: guide.metaDescription,
      url: path,
      siteName: "UniMe",
      type: "article",
      publishedTime: guide.datePublished,
      modifiedTime: guide.dateModified,
      authors: [guide.author],
      locale: "en_LK",
      images: [{ url: "/share.png", width: 1200, height: 630, alt: guide.title }],
    },
    twitter: {
      card: "summary_large_image",
      title: guide.metaTitle,
      description: guide.metaDescription,
      images: ["/share.png"],
    },
  };
}

export default async function SingleGuidePage({ params }: PageProps) {
  const [{ slug }, authCtx, catalog] = await Promise.all([
    params,
    getOptionalAuthenticatedContext().catch(() => null),
    getMarketplaceCatalog(),
  ]);

  const guide = getBuyingGuideBySlug(slug);
  if (!guide) {
    notFound();
  }

  const profile = authCtx?.profile;
  const productBySlug = new Map(catalog.products.map((p) => [p.slug, p]));
  const featuredItems = guide.featuredSlugs
    .map((s) => productBySlug.get(s))
    .filter((item): item is NonNullable<typeof item> => Boolean(item));
  const otherGuides = BUYING_GUIDES.filter((g) => g.slug !== guide.slug);
  const pageUrl = `${SITE_URL}/marketplace/guides/${guide.slug}`;

  const schema = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Article",
        "@id": `${pageUrl}#article`,
        headline: guide.title,
        description: guide.metaDescription,
        url: pageUrl,
        datePublished: guide.datePublished,
        dateModified: guide.dateModified,
        inLanguage: "en",
        image: `${SITE_URL}/share.png`,
        author: {
          "@type": "Organization",
          name: guide.author,
          url: `${SITE_URL}/about`,
        },
        publisher: {
          "@id": `${SITE_URL}/#organization`,
        },
        mainEntityOfPage: {
          "@type": "WebPage",
          "@id": pageUrl,
        },
      },
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "Home", item: `${SITE_URL}/` },
          { "@type": "ListItem", position: 2, name: "Marketplace", item: `${SITE_URL}/marketplace` },
          {
            "@type": "ListItem",
            position: 3,
            name: "Compatibility Guides",
            item: `${SITE_URL}/marketplace/guides`,
          },
          {
            "@type": "ListItem",
            position: 4,
            name: guide.title,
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
            href="/marketplace/guides"
            style={{ display: "inline-flex", alignItems: "center", gap: "5px" }}
          >
            <ArrowLeft size={14} aria-hidden />
            All Buying Guides
          </Link>
          <span aria-hidden>/</span>
          <Link href={`/marketplace/${guide.categorySlug}`}>{guide.categoryLabel}</Link>
          <span aria-hidden>/</span>
          <span style={{ color: "var(--ink)", fontWeight: 500 }}>{guide.metaTitle.replace(" | UniMe", "")}</span>
        </nav>

        <header className="mkt-hero">
          <div className="mkt-hero__top">
            <Link
              href={`/marketplace/${guide.categorySlug}`}
              className="mkt-eyebrow"
              style={{ textDecoration: "none" }}
            >
              UniMe Buying Guide · {guide.categoryLabel}
            </Link>
            <div className="mkt-stats">
              <span className="mkt-stat-pill">
                <User size={13} aria-hidden />
                {guide.author}
              </span>
              <span className="mkt-stat-pill">
                <Calendar size={13} aria-hidden />
                Updated <time dateTime={guide.dateModified}>8 Dec 2026</time>
              </span>
              <span className="mkt-stat-pill">{guide.readMinutes} min read</span>
            </div>
          </div>
          <h1 className="mkt-hero__title">{guide.title}</h1>
          <p className="mkt-hero__lead">{guide.summary}</p>
        </header>

        <div className="mkt-detail-grid">
          <article className="mkt-panel" style={{ gap: "20px" }}>
            <section aria-labelledby="quick-checklist-h">
              <h2 id="quick-checklist-h" className="mkt-section-title" style={{ marginBottom: "10px" }}>
                Quick Pre-Purchase Checklist
              </h2>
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
                {guide.checklist.map((item) => (
                  <li
                    key={item}
                    style={{
                      display: "flex",
                      alignItems: "flex-start",
                      gap: "9px",
                      fontSize: "14px",
                      lineHeight: 1.55,
                      color: "var(--ink)",
                    }}
                  >
                    <CheckCircle2
                      size={17}
                      style={{ color: "var(--action)", flexShrink: 0, marginTop: "2px" }}
                      aria-hidden
                    />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </section>

            {guide.sections.map((section) => (
              <section
                key={section.heading}
                style={{
                  display: "flex",
                  flexDirection: "column",
                  gap: "10px",
                  paddingTop: "14px",
                  borderTop: "1px solid var(--line)",
                }}
              >
                <h2 className="mkt-section-title">{section.heading}</h2>
                {section.paragraphs.map((para) => (
                  <p
                    key={para}
                    style={{ margin: 0, fontSize: "14.5px", lineHeight: 1.65, color: "var(--muted)" }}
                  >
                    {para}
                  </p>
                ))}
                {section.bullets && section.bullets.length > 0 && (
                  <ul
                    style={{
                      margin: "4px 0 0",
                      paddingLeft: "18px",
                      display: "flex",
                      flexDirection: "column",
                      gap: "8px",
                      fontSize: "14px",
                      lineHeight: 1.6,
                      color: "var(--ink)",
                      listStyle: "disc",
                    }}
                  >
                    {section.bullets.map((bullet) => (
                      <li key={bullet}>{bullet}</li>
                    ))}
                  </ul>
                )}
              </section>
            ))}

            <div
              style={{
                display: "flex",
                flexWrap: "wrap",
                alignItems: "center",
                justifyContent: "space-between",
                gap: "12px",
                paddingTop: "14px",
                borderTop: "1px solid var(--line)",
                fontSize: "13px",
                color: "var(--muted)",
              }}
            >
              <span>
                Written by <strong>{guide.author}</strong> · Published{" "}
                <time dateTime={guide.datePublished}>8 Dec 2026</time>
              </span>
              <Link
                href="/marketplace/methodology"
                style={{ color: "var(--action)", fontWeight: 600, textDecoration: "underline" }}
              >
                How UniMe verifies store prices →
              </Link>
            </div>
          </article>

          <aside style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
            <div className="mkt-panel">
              <p className="mkt-eyebrow">Compare Mentioned Items</p>
              <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
                {featuredItems.map((item) => (
                  <Link
                    key={item.id}
                    href={`/marketplace/item/${item.slug}`}
                    className="mkt-cat-card"
                    style={{ padding: "14px", gap: "6px" }}
                  >
                    <div className="mkt-cat-card__top">
                      <span className="mkt-badge">
                        {item.hasVerifiedOffers ? "Verified listing" : `${item.offers.length} stores`}
                      </span>
                      <span style={{ fontWeight: 700, fontSize: "13.5px", color: "var(--ink)" }}>
                        {item.hasVerifiedOffers && item.verifiedLowestPriceLkr !== null
                          ? formatLkr(item.verifiedLowestPriceLkr)
                          : item.lowestPriceLkr !== null
                            ? `~${formatLkr(item.lowestPriceLkr)}`
                            : "Compare"}
                      </span>
                    </div>
                    <strong style={{ fontSize: "14px", lineHeight: 1.35, color: "var(--ink)" }}>
                      {item.name}
                    </strong>
                    <div className="mkt-cat-card__foot" style={{ paddingTop: "2px", fontSize: "12.5px" }}>
                      <span>Compare LKR prices</span>
                      <ArrowUpRight size={14} aria-hidden />
                    </div>
                  </Link>
                ))}
              </div>
            </div>

            <div className="mkt-panel">
              <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                <BookOpen size={16} style={{ color: "var(--action)" }} aria-hidden />
                <p className="mkt-eyebrow">More Student Guides</p>
              </div>
              <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
                {otherGuides.map((other) => (
                  <Link
                    key={other.slug}
                    href={`/marketplace/guides/${other.slug}`}
                    style={{
                      fontSize: "13.5px",
                      fontWeight: 600,
                      color: "var(--action)",
                      textDecoration: "none",
                      lineHeight: 1.4,
                    }}
                  >
                    {other.title} →
                  </Link>
                ))}
              </div>
            </div>
          </aside>
        </div>
      </div>
    </AccountShell>
  );
}
