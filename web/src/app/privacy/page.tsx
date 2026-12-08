import type { Metadata } from "next";
import { ArrowLeft, ShieldCheck } from "lucide-react";
import Link from "next/link";
import AccountShell from "@/components/AccountShell";
import { getOptionalAuthenticatedContext } from "@/lib/auth/session";
import { SITE_URL } from "@/lib/seo";
import "@/styles/marketplace.css";

const PAGE_TITLE = "Privacy Policy | UniMe";
const PAGE_DESCRIPTION =
  "How UniMe handles Google sign-in, Sri Lankan university email verification, private Student ID uploads, UniMe AI prompts, and account deletion.";

export const metadata: Metadata = {
  title: PAGE_TITLE,
  description: PAGE_DESCRIPTION,
  alternates: { canonical: "/privacy" },
  openGraph: {
    title: PAGE_TITLE,
    description: PAGE_DESCRIPTION,
    url: "/privacy",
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

export default async function PrivacyPolicyPage() {
  const authCtx = await getOptionalAuthenticatedContext().catch(() => null);
  const profile = authCtx?.profile;
  const pageUrl = `${SITE_URL}/privacy`;

  const schema = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "WebPage",
        "@id": `${pageUrl}#webpage`,
        name: "UniMe Privacy Policy",
        description: PAGE_DESCRIPTION,
        url: pageUrl,
        dateModified: "2026-12-08",
        isPartOf: { "@id": `${SITE_URL}/#website` },
      },
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "Home", item: `${SITE_URL}/` },
          { "@type": "ListItem", position: 2, name: "Privacy Policy", item: pageUrl },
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
          <span style={{ color: "var(--ink)", fontWeight: 500 }}>Privacy Policy</span>
        </nav>

        <section className="mkt-hero">
          <p className="mkt-eyebrow">Trust &amp; Legal · Last updated 8 December 2026</p>
          <h1 className="mkt-hero__title">UniMe Privacy Policy</h1>
          <p className="mkt-hero__lead">
            Plain-language summary of what data UniMe collects when Sri Lankan students browse the
            Tech Marketplace, sign in with Google, or verify their Student ID.
          </p>
        </section>

        <article className="mkt-panel">
          <h2 className="mkt-section-title">1. Browsing without an account</h2>
          <p style={{ margin: 0, fontSize: "14.5px", lineHeight: 1.65, color: "var(--muted)" }}>
            You can browse the UniMe Tech Marketplace, compatibility guides, and price methodology
            without signing in or creating an account. UniMe uses cookie-free Cloudflare Web
            Analytics to measure aggregate page traffic and load speed without cross-site tracking
            cookies or third-party ad networks.
          </p>

          <h2 className="mkt-section-title">2. Google OAuth sign-in &amp; profile data</h2>
          <p style={{ margin: 0, fontSize: "14.5px", lineHeight: 1.65, color: "var(--muted)" }}>
            When you sign in with Google to use UniMe AI or Campus Chat, UniMe receives your name,
            email address, and Google profile photo from Google OAuth. Your session is stored in an
            HTTP-only authentication cookie. During onboarding you may also choose a public handle,
            university name, faculty/degree, and short student bio.
          </p>

          <h2 className="mkt-section-title">3. University email &amp; Student ID verification</h2>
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
              <strong>University Google email:</strong> If your Google account uses an active Sri
              Lankan institutional domain (for example, supported <code>.ac.lk</code> Google
              Workspace accounts), UniMe verifies your campus status automatically without requiring
              a Student ID photo.
            </li>
            <li>
              <strong>Student ID uploads:</strong> If you upload a Student ID image for manual
              verification, the file is stored in a private, non-public Cloudflare R2 bucket and is
              accessible only to authorized UniMe reviewers via authenticated admin routes.
            </li>
            <li>
              <strong>Duplicate-account protection:</strong> Student registration numbers are stored
              as one-way keyed HMAC-SHA256 hashes—never displayed publicly—to prevent duplicate
              impersonation accounts.
            </li>
            <li>
              <strong>AI-assisted pre-check:</strong> Uploaded ID images may undergo automated
              document-legibility pre-checks before human admin review, and are never sold or shared
              with advertisers.
            </li>
          </ul>

          <h2 className="mkt-section-title">4. UniMe AI &amp; Campus Chat</h2>
          <p style={{ margin: 0, fontSize: "14.5px", lineHeight: 1.65, color: "var(--muted)" }}>
            UniMe AI prompt history is kept locally in your browser storage; server-side telemetry
            tracks only daily prompt quota counts (not your full chat transcripts) so fair usage
            limits work reliably. Messages posted in Campus Chat rooms are visible to signed-in
            members in those rooms and may be moderated for safety.
          </p>

          <h2 className="mkt-section-title">5. Data deletion &amp; control</h2>
          <p style={{ margin: 0, fontSize: "14.5px", lineHeight: 1.65, color: "var(--muted)" }}>
            Signed-in members can update their profile or permanently delete their UniMe account,
            profile record, and verification proof anytime from{" "}
            <Link
              href="/settings/profile"
              style={{ color: "var(--action)", fontWeight: 600, textDecoration: "underline" }}
            >
              Profile Settings
            </Link>
            . For privacy requests or takedowns, reach us through the{" "}
            <Link
              href="/contact"
              style={{ color: "var(--action)", fontWeight: 600, textDecoration: "underline" }}
            >
              Contact page
            </Link>
            .
          </p>

          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: "8px",
              paddingTop: "10px",
              borderTop: "1px solid var(--line)",
              fontSize: "13px",
              color: "var(--muted)",
            }}
          >
            <ShieldCheck size={16} style={{ color: "var(--action)", flexShrink: 0 }} aria-hidden />
            <span>
              Related: <Link href="/terms" style={{ color: "var(--action)", textDecoration: "underline" }}>Terms of Use</Link> ·{" "}
              <Link href="/about" style={{ color: "var(--action)", textDecoration: "underline" }}>About UniMe</Link> ·{" "}
              <Link href="/student-tools" style={{ color: "var(--action)", textDecoration: "underline" }}>Student Eligibility</Link>
            </span>
          </div>
        </article>
      </div>
    </AccountShell>
  );
}
