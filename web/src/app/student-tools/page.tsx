import type { Metadata } from "next";
import { ArrowLeft, Bot, CheckCircle2, MessageSquare, ShieldCheck, Store } from "lucide-react";
import Link from "next/link";
import AccountShell from "@/components/AccountShell";
import { getOptionalAuthenticatedContext } from "@/lib/auth/session";
import { SITE_URL } from "@/lib/seo";
import "@/styles/marketplace.css";

const PAGE_TITLE = "Student Access: UniMe AI & Verified Campus Chat | UniMe";
const PAGE_DESCRIPTION =
  "See who qualifies for UniMe AI study help and verified Sri Lankan campus chat, how university email and Student ID verification work, and how to sign in.";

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
          <h1 className="mkt-hero__title">UniMe AI &amp; Verified Campus Chat</h1>
          <p className="mkt-hero__lead">
            Anyone can browse the public Tech Marketplace without an account. Sign in with Google to
            unlock UniMe AI study help and verify your Sri Lankan university status for campus chat.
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
              Built for Sri Lankan university coursework, coding debugging, electronics wiring checks,
              and exam revision—with explanations designed to help you learn rather than copy.
            </p>
            <ul
              style={{
                margin: 0,
                paddingLeft: "18px",
                display: "flex",
                flexDirection: "column",
                gap: "6px",
                fontSize: "13.5px",
                lineHeight: 1.55,
                color: "var(--ink)",
                listStyle: "disc",
              }}
            >
              <li>Code walkthroughs, error debugging, and data-structures explanations.</li>
              <li>ESP32, Arduino, circuit wiring, and semester project troubleshooting.</li>
              <li>Free daily prompt quota for signed-in UniMe accounts.</li>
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
              Moderated campus discussion rooms where students across Sri Lankan state and private
              universities share project advice, lab notes, and local hardware tips.
            </p>
            <ul
              style={{
                margin: 0,
                paddingLeft: "18px",
                display: "flex",
                flexDirection: "column",
                gap: "6px",
                fontSize: "13.5px",
                lineHeight: 1.55,
                color: "var(--ink)",
                listStyle: "disc",
              }}
            >
              <li>Access is gated to signed-in members to reduce spam and anonymous bots.</li>
              <li>Verified badges show confirmed Sri Lankan university status.</li>
              <li>Built-in moderation and reporting controls keep rooms constructive.</li>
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
            Two ways Sri Lankan university students get verified
          </h2>
          <p style={{ margin: 0, fontSize: "14.5px", lineHeight: 1.6, color: "var(--muted)" }}>
            Students from any UGC-recognized state university, private university, or Sri Lankan
            higher-education institute can join UniMe free during early access.
          </p>
          <div className="mkt-cat-grid">
            <div className="mkt-p2p-rules">
              <div className="mkt-p2p-rule">
                <CheckCircle2 size={18} style={{ color: "var(--action)", flexShrink: 0 }} aria-hidden />
                <span>
                  <strong>Option 1 · Instant University Google Email:</strong> Sign in with your
                  official campus Google Workspace email (for example, supported{" "}
                  <code>.ac.lk</code> domains) and your student status verifies automatically.
                </span>
              </div>
            </div>
            <div className="mkt-p2p-rules">
              <div className="mkt-p2p-rule">
                <CheckCircle2 size={18} style={{ color: "var(--action)", flexShrink: 0 }} aria-hidden />
                <span>
                  <strong>Option 2 · Student ID Photo Check:</strong> Sign in with any personal
                  Google account, then upload your university Student ID in{" "}
                  <Link
                    href={isSignedIn ? "/settings/profile#verification-h" : "/login"}
                    style={{ color: "var(--action)", textDecoration: "underline", fontWeight: 600 }}
                  >
                    Profile Settings
                  </Link>{" "}
                  for private verification review.
                </span>
              </div>
            </div>
          </div>

          <div
            style={{
              display: "flex",
              flexWrap: "wrap",
              alignItems: "center",
              justifyContent: "space-between",
              gap: "12px",
              paddingTop: "8px",
              borderTop: "1px solid var(--line)",
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: "8px", fontSize: "13.5px", color: "var(--muted)" }}>
              <Store size={16} style={{ color: "var(--action)" }} aria-hidden />
              <span>
                <strong>Planned next:</strong> Campus Buy &amp; Sell (v1.1) will let verified
                students post used tech gear.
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
