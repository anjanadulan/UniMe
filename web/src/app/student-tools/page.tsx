import type { Metadata } from "next";
import { ArrowLeft, Bot, CheckCircle2, GraduationCap, MessageSquare, ShieldCheck, Store } from "lucide-react";
import Link from "next/link";
import AccountShell from "@/components/AccountShell";
import { getOptionalAuthenticatedContext } from "@/lib/auth/session";
import { SITE_URL } from "@/lib/seo";
import "@/styles/marketplace.css";

const PAGE_TITLE = "Student Access: UniMe AI & Verified Campus Chat | UniMe";
const PAGE_DESCRIPTION =
  "See how Sri Lankan university students qualify for UniMe AI study help and verified campus chat via campus Google email or private Student ID checks.";

export const metadata: Metadata = {
  title: PAGE_TITLE,
  description: PAGE_DESCRIPTION,
  alternates: {
    canonical: "/student-tools",
  },
  openGraph: {
    title: PAGE_TITLE,
    description: PAGE_DESCRIPTION,
    url: "/student-tools",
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

const SUPPORTED_CAMPUSES = [
  "University of Colombo (UoC & UCSC)",
  "University of Moratuwa (UoM)",
  "University of Peradeniya (UoP)",
  "University of Sri Jayewardenepura (USJ)",
  "University of Kelaniya (UoK)",
  "University of Ruhuna (UoR)",
  "Sabaragamuwa, Wayamba, Rajarata & Eastern Universities",
  "SLIIT, IIT, NSBM, KDU, APIIT & recognized private institutes",
];

export default async function StudentToolsOverviewPage() {
  const authCtx = await getOptionalAuthenticatedContext().catch(() => null);
  const profile = authCtx?.profile;
  const isSignedIn = Boolean(authCtx?.user);
  const isVerified = profile?.verificationStatus === "verified";
  const pageUrl = `${SITE_URL}/student-tools`;

  const schema = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "WebPage",
        "@id": `${pageUrl}#webpage`,
        name: "UniMe Student Tools & Eligibility",
        description: PAGE_DESCRIPTION,
        url: pageUrl,
        dateModified: "2026-12-08",
        isPartOf: { "@id": `${SITE_URL}/#website` },
      },
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "Home", item: `${SITE_URL}/` },
          {
            "@type": "ListItem",
            position: 2,
            name: "Student Tools & Eligibility",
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
            href="/"
            style={{ display: "inline-flex", alignItems: "center", gap: "5px" }}
          >
            <ArrowLeft size={14} aria-hidden />
            UniMe Home
          </Link>
          <span aria-hidden>/</span>
          <span style={{ color: "var(--ink)", fontWeight: 500 }}>Student Tools &amp; Eligibility</span>
        </nav>

        <section className="mkt-hero">
          <p className="mkt-eyebrow">UniMe Early Access · Sri Lanka</p>
          <h1 className="mkt-hero__title">UniMe AI &amp; Verified Campus Chat for Sri Lankan Students</h1>
          <p className="mkt-hero__lead">
            Anyone can browse the public UniMe Tech Marketplace without an account. Signing in with
            Google unlocks UniMe AI study assistance and verified campus chat rooms built
            specifically for university communities across Sri Lanka.
          </p>
          <div style={{ display: "flex", flexWrap: "wrap", gap: "10px", paddingTop: "6px" }}>
            {!isSignedIn ? (
              <Link className="btn btn--primary" href="/login">
                Sign in with Google
              </Link>
            ) : (
              <>
                <Link className="btn btn--primary" href="/ai">
                  Open UniMe AI
                </Link>
                <Link className="btn btn--secondary" href="/chat">
                  Open Campus Chat
                </Link>
              </>
            )}
            <Link className="btn btn--secondary" href="/marketplace">
              Browse Tech Marketplace
            </Link>
          </div>
        </section>

        <figure
          className="mkt-panel"
          style={{ margin: 0, padding: "14px", gap: "10px" }}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/share.png"
            alt="UniMe student platform overview showing local Sri Lankan tech price comparison, UniMe AI study assistant, and verified campus chat"
            width={1200}
            height={630}
            loading="eager"
            decoding="async"
            fetchPriority="high"
            style={{
              width: "100%",
              height: "auto",
              borderRadius: "14px",
              border: "1px solid var(--line)",
            }}
          />
          <figcaption style={{ fontSize: "12.5px", color: "var(--muted)", textAlign: "center" }}>
            UniMe combines public Sri Lankan tech price comparison with signed-in student study
            tools and moderated campus chat.
          </figcaption>
        </figure>

        <div className="mkt-cat-grid">
          <section className="mkt-panel">
            <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
              <span className="mkt-cat-icon">
                <Bot size={22} aria-hidden />
              </span>
              <div>
                <p className="mkt-eyebrow">Signed-in Tool · Live</p>
                <h2 className="mkt-section-title">UniMe AI Study Assistant</h2>
              </div>
            </div>
            <p style={{ margin: 0, fontSize: "14.5px", lineHeight: 1.6, color: "var(--muted)" }}>
              Designed for Sri Lankan university coursework, coding debugging, hardware project
              wiring checks, and exam revision—focusing on step-by-step understanding rather than
              blind copy-paste answers.
            </p>
            <ul
              style={{
                margin: 0,
                paddingLeft: "18px",
                display: "flex",
                flexDirection: "column",
                gap: "8px",
                fontSize: "13.5px",
                lineHeight: 1.55,
                color: "var(--ink)",
                listStyle: "disc",
              }}
            >
              <li>
                <strong>Code &amp; algorithm walkthroughs:</strong> Trace Python, Java, C/C++, React,
                and SQL errors with clear explanations of root causes.
              </li>
              <li>
                <strong>IoT &amp; embedded project checks:</strong> Double-check ESP32 3.3V wiring,
                Arduino Uno CH340 setup, sensor libraries, and power-supply sizing.
              </li>
              <li>
                <strong>Local browser history:</strong> Your chat transcripts stay in your own
                browser storage; UniMe only counts daily prompt quotas server-side.
              </li>
              <li>
                <strong>Fast &amp; Smart modes:</strong> Switch between quick concept answers and
                deeper reasoning with a free daily early-access prompt allowance.
              </li>
            </ul>
            <div style={{ marginTop: "auto", paddingTop: "6px" }}>
              <Link
                className="btn btn--primary"
                href={isSignedIn ? "/ai" : "/login?next=/ai"}
              >
                {isSignedIn ? "Launch UniMe AI" : "Sign in to use UniMe AI"}
              </Link>
            </div>
          </section>

          <section className="mkt-panel">
            <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
              <span className="mkt-cat-icon">
                <MessageSquare size={22} aria-hidden />
              </span>
              <div>
                <p className="mkt-eyebrow">Verified Students · Live</p>
                <h2 className="mkt-section-title">Verified Campus Chat</h2>
              </div>
            </div>
            <p style={{ margin: 0, fontSize: "14.5px", lineHeight: 1.6, color: "var(--muted)" }}>
              Moderated Sri Lankan university discussion rooms where students ask project questions,
              compare local component shops, and coordinate across faculties without anonymous
              classifieds spam.
            </p>
            <ul
              style={{
                margin: 0,
                paddingLeft: "18px",
                display: "flex",
                flexDirection: "column",
                gap: "8px",
                fontSize: "13.5px",
                lineHeight: 1.55,
                color: "var(--ink)",
                listStyle: "disc",
              }}
            >
              <li>
                <strong>Student-verified badges:</strong> Easily distinguish verified Sri Lankan
                university students from unverified newcomers.
              </li>
              <li>
                <strong>Focused campus rooms:</strong> Ask for debugging help, local lab-part
                availability, or laptop upgrade recommendations.
              </li>
              <li>
                <strong>Active safety moderation:</strong> Built-in message reporting, rate limits,
                and clear community rules keep channels constructive.
              </li>
              <li>
                <strong>Ready for Campus Buy &amp; Sell (v1.1):</strong> Verifying your student
                status now also unlocks day-one posting when P2P campus listings open.
              </li>
            </ul>
            <div style={{ marginTop: "auto", paddingTop: "6px" }}>
              <Link
                className="btn btn--secondary"
                href={isSignedIn ? "/chat" : "/login?next=/chat"}
              >
                {isSignedIn ? "Open Campus Chat" : "Sign in to join Campus Chat"}
              </Link>
            </div>
          </section>
        </div>

        <section className="mkt-panel" aria-labelledby="eligibility-heading">
          <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
            <ShieldCheck size={18} style={{ color: "var(--action)" }} aria-hidden />
            <p className="mkt-eyebrow">Who qualifies &amp; how verification works</p>
          </div>
          <h2 id="eligibility-heading" className="mkt-section-title">
            Two ways Sri Lankan university students verify their account
          </h2>
          <p style={{ margin: 0, fontSize: "14.5px", lineHeight: 1.6, color: "var(--muted)" }}>
            Undergraduates, postgraduates, and diploma students enrolled at any UGC-recognized Sri
            Lankan state university, private university, or higher-education institute can join free
            during early access.
          </p>
          <div className="mkt-cat-grid">
            <div className="mkt-p2p-rules">
              <div className="mkt-p2p-rule">
                <CheckCircle2 size={18} style={{ color: "var(--action)", flexShrink: 0 }} aria-hidden />
                <span>
                  <strong>Option 1 · Instant University Google Email:</strong> Sign in with your
                  official campus Google Workspace email (for example, supported{" "}
                  <code>.ac.lk</code> university domains). UniMe confirms Google OAuth ownership and
                  grants verified status immediately—no ID photo needed.
                </span>
              </div>
            </div>
            <div className="mkt-p2p-rules">
              <div className="mkt-p2p-rule">
                <CheckCircle2 size={18} style={{ color: "var(--action)", flexShrink: 0 }} aria-hidden />
                <span>
                  <strong>Option 2 · Private Student ID Check:</strong> If your university uses
                  Microsoft 365/Outlook or you prefer signing in with personal Gmail, upload a photo
                  of your Student ID in{" "}
                  <Link
                    href={isSignedIn ? "/settings/profile#verification-h" : "/login"}
                    style={{ color: "var(--action)", textDecoration: "underline", fontWeight: 600 }}
                  >
                    Profile Settings
                  </Link>
                  . Files are stored in a private Cloudflare R2 bucket and reviewed solely for
                  campus verification.
                </span>
              </div>
            </div>
          </div>

          <div style={{ display: "flex", flexDirection: "column", gap: "10px", paddingTop: "6px" }}>
            <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
              <GraduationCap size={17} style={{ color: "var(--action)" }} aria-hidden />
              <h3 className="mkt-section-title" style={{ fontSize: "17px" }}>
                Supported Sri Lankan Universities &amp; Institutes
              </h3>
            </div>
            <p style={{ margin: 0, fontSize: "13.5px", lineHeight: 1.55, color: "var(--muted)" }}>
              Students from all recognized campuses across Sri Lanka can select their university
              during onboarding (or enter a custom institute name):
            </p>
            <div style={{ display: "flex", flexWrap: "wrap", gap: "8px" }}>
              {SUPPORTED_CAMPUSES.map((campus) => (
                <span key={campus} className="mkt-badge" style={{ padding: "5px 11px", color: "var(--ink)" }}>
                  {campus}
                </span>
              ))}
            </div>
          </div>

          <div
            style={{
              display: "flex",
              flexWrap: "wrap",
              alignItems: "center",
              justifyContent: "space-between",
              gap: "12px",
              paddingTop: "10px",
              borderTop: "1px solid var(--line)",
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: "8px", fontSize: "13.5px", color: "var(--muted)" }}>
              <Store size={16} style={{ color: "var(--action)", flexShrink: 0 }} aria-hidden />
              <span>
                <strong>Privacy &amp; control:</strong> Read our{" "}
                <Link href="/privacy" style={{ color: "var(--action)", textDecoration: "underline" }}>
                  Privacy Policy
                </Link>{" "}
                or{" "}
                <Link href="/terms" style={{ color: "var(--action)", textDecoration: "underline" }}>
                  Terms of Use
                </Link>{" "}
                for how verification records and account deletion work.
              </span>
            </div>
            {isSignedIn && isVerified ? (
              <span className="mkt-badge mkt-badge--ok">Your student account is verified</span>
            ) : (
              <Link className="account-nav-link" href="/marketplace/campus-p2p">
                See Campus Buy &amp; Sell preview →
              </Link>
            )}
          </div>
        </section>
      </div>
    </AccountShell>
  );
}
