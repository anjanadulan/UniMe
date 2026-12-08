import type { Metadata } from "next";
import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import AccountShell from "@/components/AccountShell";
import { getOptionalAuthenticatedContext } from "@/lib/auth/session";
import { SITE_URL } from "@/lib/seo";
import "@/styles/marketplace.css";

const PAGE_TITLE = "Terms of Use | UniMe";
const PAGE_DESCRIPTION =
  "Terms governing use of UniMe Tech Marketplace price comparisons, UniMe AI study assistance, and verified Sri Lankan campus chat.";

export const metadata: Metadata = {
  title: PAGE_TITLE,
  description: PAGE_DESCRIPTION,
  alternates: { canonical: "/terms" },
  openGraph: {
    title: PAGE_TITLE,
    description: PAGE_DESCRIPTION,
    url: "/terms",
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

export default async function TermsOfUsePage() {
  const authCtx = await getOptionalAuthenticatedContext().catch(() => null);
  const profile = authCtx?.profile;
  const pageUrl = `${SITE_URL}/terms`;

  const schema = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "WebPage",
        "@id": `${pageUrl}#webpage`,
        name: "UniMe Terms of Use",
        description: PAGE_DESCRIPTION,
        url: pageUrl,
        dateModified: "2026-12-08",
        isPartOf: { "@id": `${SITE_URL}/#website` },
      },
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "Home", item: `${SITE_URL}/` },
          { "@type": "ListItem", position: 2, name: "Terms of Use", item: pageUrl },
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
          <span style={{ color: "var(--ink)", fontWeight: 500 }}>Terms of Use</span>
        </nav>

        <section className="mkt-hero">
          <p className="mkt-eyebrow">Trust &amp; Legal · Effective 8 December 2026</p>
          <h1 className="mkt-hero__title">UniMe Terms of Use</h1>
          <p className="mkt-hero__lead">
            Clear rules for using UniMe&apos;s early-access Tech Marketplace, UniMe AI study tools,
            and verified Sri Lankan campus chat.
          </p>
        </section>

        <article className="mkt-panel">
          <h2 className="mkt-section-title">1. Independent price comparison disclaimer</h2>
          <p style={{ margin: 0, fontSize: "14.5px", lineHeight: 1.65, color: "var(--muted)" }}>
            UniMe Tech Marketplace is an independent price-comparison catalog for Sri Lankan
            students. UniMe does not sell hardware directly, process payments, or guarantee live
            retailer stock, delivery fees, or store warranties. All purchases happen directly on the
            named retailer&apos;s website under that store&apos;s own terms. Read our{" "}
            <Link
              href="/marketplace/methodology"
              style={{ color: "var(--action)", fontWeight: 600, textDecoration: "underline" }}
            >
              Price Methodology
            </Link>{" "}
            for how verified listings vs. unverified search links are labeled.
          </p>

          <h2 className="mkt-section-title">2. Student accounts &amp; verification honesty</h2>
          <p style={{ margin: 0, fontSize: "14.5px", lineHeight: 1.65, color: "var(--muted)" }}>
            You agree to provide accurate university information when verifying your account.
            Submitting forged Student IDs, impersonating another student, or operating spam accounts
            results in verification rejection or account suspension.
          </p>

          <h2 className="mkt-section-title">3. Academic integrity for UniMe AI</h2>
          <p style={{ margin: 0, fontSize: "14.5px", lineHeight: 1.65, color: "var(--muted)" }}>
            UniMe AI is provided as a study and debugging assistant. Students remain responsible for
            following their university&apos;s academic integrity and plagiarism policies and for
            verifying technical, circuit, or code output before submitting coursework or powering
            hardware.
          </p>

          <h2 className="mkt-section-title">4. Campus Chat community standards</h2>
          <p style={{ margin: 0, fontSize: "14.5px", lineHeight: 1.65, color: "var(--muted)" }}>
            Keep Campus Chat respectful and relevant to Sri Lankan university life, coursework, and
            student projects. Harassment, doxxing, scams, exam-leak solicitation, and unsolicited
            commercial spam are prohibited and may lead to message removal or account restriction.
          </p>

          <h2 className="mkt-section-title">5. Early-access service availability</h2>
          <p style={{ margin: 0, fontSize: "14.5px", lineHeight: 1.65, color: "var(--muted)" }}>
            UniMe is in active early access and provided &ldquo;as is.&rdquo; Features such as daily
            AI quotas, tracked store lists, and planned Campus Buy &amp; Sell (v1.1) may evolve as
            we expand across Sri Lankan campuses. Questions? Visit our{" "}
            <Link
              href="/contact"
              style={{ color: "var(--action)", fontWeight: 600, textDecoration: "underline" }}
            >
              Contact page
            </Link>
            .
          </p>
        </article>
      </div>
    </AccountShell>
  );
}
