import type { Metadata } from "next";
import { ArrowLeft, ExternalLink, MessageCircle, ShieldAlert, Wrench } from "lucide-react";
import Link from "next/link";
import AccountShell from "@/components/AccountShell";
import { getOptionalAuthenticatedContext } from "@/lib/auth/session";
import { SITE_URL } from "@/lib/seo";
import "@/styles/marketplace.css";

const PAGE_TITLE = "Contact UniMe | Report Prices & Campus Support";
const PAGE_DESCRIPTION =
  "Contact the UniMe team in Sri Lanka to report outdated tech prices, request university email domain support, or share student feedback.";

export const metadata: Metadata = {
  title: PAGE_TITLE,
  description: PAGE_DESCRIPTION,
  alternates: { canonical: "/contact" },
  openGraph: {
    title: PAGE_TITLE,
    description: PAGE_DESCRIPTION,
    url: "/contact",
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

export default async function ContactPage() {
  const authCtx = await getOptionalAuthenticatedContext().catch(() => null);
  const profile = authCtx?.profile;
  const pageUrl = `${SITE_URL}/contact`;

  const schema = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "ContactPage",
        "@id": `${pageUrl}#webpage`,
        name: "Contact UniMe",
        description: PAGE_DESCRIPTION,
        url: pageUrl,
        mainEntity: { "@id": `${SITE_URL}/#organization` },
        isPartOf: { "@id": `${SITE_URL}/#website` },
      },
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "Home", item: `${SITE_URL}/` },
          { "@type": "ListItem", position: 2, name: "Contact", item: pageUrl },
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
          <span style={{ color: "var(--ink)", fontWeight: 500 }}>Contact</span>
        </nav>

        <section className="mkt-hero">
          <p className="mkt-eyebrow">Contact &amp; Feedback · Sri Lanka</p>
          <h1 className="mkt-hero__title">Contact the UniMe team</h1>
          <p className="mkt-hero__lead">
            Report an outdated Sri Lankan store price, ask us to add your university email domain,
            or suggest features for your campus.
          </p>
        </section>

        <div className="mkt-cat-grid">
          <section className="mkt-panel">
            <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
              <span className="mkt-cat-icon">
                <Wrench size={20} aria-hidden />
              </span>
              <div>
                <p className="mkt-eyebrow">Catalog &amp; Bug Reports</p>
                <h2 className="mkt-section-title">GitHub Issues</h2>
              </div>
            </div>
            <p style={{ margin: 0, fontSize: "14px", lineHeight: 1.6, color: "var(--muted)" }}>
              Best channel for reporting an outdated retailer price, submitting an exact store SKU
              URL, requesting a Sri Lankan university <code>.ac.lk</code> email domain, or flagging
              a bug.
            </p>
            <div style={{ marginTop: "auto", paddingTop: "6px" }}>
              <a
                className="btn btn--primary"
                href="https://github.com/anjanadulan/UniMe/issues"
                target="_blank"
                rel="noopener noreferrer"
              >
                Open a GitHub Issue
              </a>
            </div>
          </section>

          <section className="mkt-panel">
            <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
              <span className="mkt-cat-icon">
                <MessageCircle size={20} aria-hidden />
              </span>
              <div>
                <p className="mkt-eyebrow">Student Community</p>
                <h2 className="mkt-section-title">Survey &amp; WhatsApp Updates</h2>
              </div>
            </div>
            <p style={{ margin: 0, fontSize: "14px", lineHeight: 1.6, color: "var(--muted)" }}>
              Vote on upcoming campus services (Campus Buy &amp; Sell, peer IT tutoring, boarding)
              or follow rollout announcements on the UniMe Sri Lanka WhatsApp Channel.
            </p>
            <div style={{ display: "flex", flexWrap: "wrap", gap: "8px", marginTop: "auto", paddingTop: "6px" }}>
              <a
                className="btn btn--secondary"
                href="https://forms.gle/uFRiuPY5a9wJiV566"
                target="_blank"
                rel="noopener noreferrer"
              >
                Campus Survey <ExternalLink size={13} aria-hidden />
              </a>
              <a
                className="btn btn--secondary"
                href="https://whatsapp.com/channel/0029Vb9lcpwEKyZLkdhN9J3R"
                target="_blank"
                rel="noopener noreferrer"
              >
                WhatsApp Channel <ExternalLink size={13} aria-hidden />
              </a>
            </div>
          </section>
        </div>

        <section className="mkt-panel">
          <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
            <ShieldAlert size={18} style={{ color: "var(--action)" }} aria-hidden />
            <p className="mkt-eyebrow">Privacy, Verification &amp; Retailer Inquiries</p>
          </div>
          <h2 className="mkt-section-title">Need to close an account or share a store feed?</h2>
          <p style={{ margin: 0, fontSize: "14.5px", lineHeight: 1.6, color: "var(--muted)" }}>
            Students can close their account in{" "}
            <Link
              href="/settings/profile"
              style={{ color: "var(--action)", fontWeight: 600, textDecoration: "underline" }}
            >
              Profile Settings
            </Link>
            . Closure disables access and removes your public profile, but it does not erase all
            records. See the <Link href="/privacy">Privacy Policy</Link> for details. Never post
            personal details or ID photos in public issues. Sri Lankan electronics and computer
            retailers who want to share accurate product feeds
            or correct a listing can open a catalog ticket on{" "}
            <a
              href="https://github.com/anjanadulan/UniMe/issues"
              target="_blank"
              rel="noopener noreferrer"
              style={{ color: "var(--action)", fontWeight: 600, textDecoration: "underline" }}
            >
              GitHub
            </a>
            .
          </p>
        </section>
      </div>
    </AccountShell>
  );
}
