import type { Metadata } from "next";
import { ArrowLeft, ExternalLink, GraduationCap, ShieldCheck } from "lucide-react";
import Link from "next/link";
import AccountShell from "@/components/AccountShell";
import { getOptionalAuthenticatedContext } from "@/lib/auth/session";
import { SITE_URL } from "@/lib/seo";
import "@/styles/marketplace.css";

const PAGE_TITLE = "About UniMe | Sri Lankan University Student Platform";
const PAGE_DESCRIPTION =
  "Learn who builds UniMe, why we track local Sri Lankan electronics and laptop accessory prices, and how we serve state and private university students.";

export const metadata: Metadata = {
  title: PAGE_TITLE,
  description: PAGE_DESCRIPTION,
  alternates: { canonical: "/about" },
  openGraph: {
    title: PAGE_TITLE,
    description: PAGE_DESCRIPTION,
    url: "/about",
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

export default async function AboutPage() {
  const authCtx = await getOptionalAuthenticatedContext().catch(() => null);
  const profile = authCtx?.profile;
  const pageUrl = `${SITE_URL}/about`;

  const schema = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "AboutPage",
        "@id": `${pageUrl}#webpage`,
        name: "About UniMe",
        description: PAGE_DESCRIPTION,
        url: pageUrl,
        mainEntity: { "@id": `${SITE_URL}/#organization` },
        isPartOf: { "@id": `${SITE_URL}/#website` },
      },
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "Home", item: `${SITE_URL}/` },
          { "@type": "ListItem", position: 2, name: "About UniMe", item: pageUrl },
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
          <Link href="/" style={{ display: "inline-flex", alignItems: "center", gap: "5px" }}>
            <ArrowLeft size={14} aria-hidden />
            UniMe Home
          </Link>
          <span aria-hidden>/</span>
          <span style={{ color: "var(--ink)", fontWeight: 500 }}>About UniMe</span>
        </nav>

        <section className="mkt-hero">
          <p className="mkt-eyebrow">About UniMe · Built in Sri Lanka</p>
          <h1 className="mkt-hero__title">Built to solve practical university bottlenecks in Sri Lanka</h1>
          <p className="mkt-hero__lead">
            UniMe is an independent, open-source student platform created for Sri Lankan state and
            private university communities—starting with local hardware price comparison, UniMe AI
            study assistance, and verified campus chat.
          </p>
        </section>

        <div className="mkt-detail-grid">
          <article className="mkt-panel">
            <h2 className="mkt-section-title">Why UniMe exists</h2>
            <p style={{ margin: 0, fontSize: "14.5px", lineHeight: 1.65, color: "var(--muted)" }}>
              Every semester, engineering, computing, and science students across Sri Lanka spend
              hours jumping between local electronics shops and computer stores to compare LKR
              prices for ESP32 boards, Arduino kits, sensors, NVMe SSDs, and laptop RAM—or sift
              through noisy public classifieds for campus gear and project help.
            </p>
            <p style={{ margin: 0, fontSize: "14.5px", lineHeight: 1.65, color: "var(--muted)" }}>
              UniMe brings those everyday student workflows into one transparent, student-verified
              platform built openly on GitHub.
            </p>

            <h2 className="mkt-section-title">What is live vs. planned</h2>
            <ul
              style={{
                margin: 0,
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
              <li>
                <strong>Live (Public):</strong>{" "}
                <Link href="/marketplace" style={{ color: "var(--action)", textDecoration: "underline" }}>
                  UniMe Tech Marketplace
                </Link>{" "}
                tracking 54 student electronics, laptop upgrade, and lab items across 8 Sri Lankan
                retailers, plus dedicated{" "}
                <Link href="/marketplace/guides" style={{ color: "var(--action)", textDecoration: "underline" }}>
                  hardware compatibility guides
                </Link>
                .
              </li>
              <li>
                <strong>Live (Signed-in Students):</strong>{" "}
                <Link href="/student-tools" style={{ color: "var(--action)", textDecoration: "underline" }}>
                  UniMe AI study help and Verified Campus Chat
                </Link>{" "}
                for students verified via university Google email or Student ID review.
              </li>
              <li>
                <strong>Planned (v1.1+):</strong> Verified{" "}
                <Link href="/marketplace/campus-p2p" style={{ color: "var(--action)", textDecoration: "underline" }}>
                  Campus Buy &amp; Sell
                </Link>{" "}
                for used student laptops and semester kits, followed by peer IT support and campus
                boarding.
              </li>
            </ul>

            <h2 className="mkt-section-title">Editorial &amp; price independence</h2>
            <p style={{ margin: 0, fontSize: "14.5px", lineHeight: 1.65, color: "var(--muted)" }}>
              UniMe is not owned by any electronics retailer and does not accept paid placement to
              reorder price comparison tables. Read our{" "}
              <Link
                href="/marketplace/methodology"
                style={{ color: "var(--action)", fontWeight: 600, textDecoration: "underline" }}
              >
                Price Comparison Methodology
              </Link>{" "}
              to see exactly how verified store URLs and timestamps are maintained.
            </p>
          </article>

          <aside style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
            <div className="mkt-panel">
              <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                <GraduationCap size={18} style={{ color: "var(--action)" }} aria-hidden />
                <p className="mkt-eyebrow">Project Maintainer &amp; Code</p>
              </div>
              <p style={{ margin: 0, fontSize: "13.5px", lineHeight: 1.55, color: "var(--muted)" }}>
                UniMe is maintained as an open-source Sri Lankan student project led by{" "}
                <strong>Anjana Dulan</strong> and campus contributors.
              </p>
              <a
                className="account-nav-link"
                href="https://github.com/anjanadulan/UniMe"
                target="_blank"
                rel="noopener noreferrer"
                style={{ gap: "6px", justifyContent: "flex-start" }}
              >
                <span>GitHub: anjanadulan/UniMe</span>
                <ExternalLink size={13} aria-hidden />
              </a>
              <a
                className="account-nav-link"
                href="https://whatsapp.com/channel/0029Vb9lcpwEKyZLkdhN9J3R"
                target="_blank"
                rel="noopener noreferrer"
                style={{ gap: "6px", justifyContent: "flex-start" }}
              >
                <span>Follow WhatsApp Channel</span>
                <ExternalLink size={13} aria-hidden />
              </a>
            </div>

            <div className="mkt-panel">
              <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                <ShieldCheck size={18} style={{ color: "var(--action)" }} aria-hidden />
                <p className="mkt-eyebrow">Trust &amp; Transparency</p>
              </div>
              <p style={{ margin: 0, fontSize: "13.5px", lineHeight: 1.55, color: "var(--muted)" }}>
                Have a question, store listing correction, or university email domain request?
              </p>
              <Link className="btn btn--primary" href="/contact">
                Contact UniMe
              </Link>
            </div>
          </aside>
        </div>
      </div>
    </AccountShell>
  );
}
