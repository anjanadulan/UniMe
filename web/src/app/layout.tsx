import type { Metadata, Viewport } from "next";
import { GeistSans } from "geist/font/sans";
import { GeistMono } from "geist/font/mono";

import "@/styles/system.css";
import "@/styles/layout.css";
import "@/styles/motion.css";
import "@/styles/unime.css";
import "@/styles/liquid-lens.css";
import "@/styles/app-accounts.css";
import "@/styles/signin-nudge.css";
import CornerBot from "@/components/CornerBot";
import GhostSignInNudge from "@/components/GhostSignInNudge";
import IntroReveal from "@/components/IntroReveal";
import LiquidLensProvider from "@/components/LiquidLensProvider";
import ProfileCompletionDrawer from "@/components/ProfileCompletionDrawer";
import SnowOverlay from "@/components/SnowOverlay";
import WelcomeModal from "@/components/WelcomeModal";
import { SITE_URL } from "@/lib/seo";

const SURVEY_URL = "https://forms.gle/uFRiuPY5a9wJiV566";
const WHATSAPP_URL = "https://whatsapp.com/channel/0029Vb9lcpwEKyZLkdhN9J3R";

const CF_BEACON_TOKEN =
  process.env.NEXT_PUBLIC_CF_BEACON_TOKEN || "8b39e26515694a27adc3f3ab4fa0f714";

const organizationSchema = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "Organization",
      "@id": `${SITE_URL}/#organization`,
      name: "UniMe",
      url: `${SITE_URL}/`,
      description:
        "UniMe is an early-access platform for Sri Lankan university students. Compare prices from local tech stores and sign in for UniMe AI study help and verified campus chat.",
      areaServed: {
        "@type": "Country",
        name: "Sri Lanka",
      },
      logo: {
        "@type": "ImageObject",
        url: `${SITE_URL}/logo.png`,
        width: 512,
        height: 512,
      },
      image: `${SITE_URL}/share.png`,
      sameAs: ["https://github.com/anjanadulan/UniMe"],
    },
    {
      "@type": "WebSite",
      "@id": `${SITE_URL}/#website`,
      url: `${SITE_URL}/`,
      name: "UniMe",
      description:
        "Compare local tech prices, use UniMe AI for study help and join verified campus chat. UniMe is in early access for Sri Lankan university students.",
      inLanguage: "en",
      publisher: {
        "@id": `${SITE_URL}/#organization`,
      },
    },
  ],
};

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: "UniMe | University Student Platform in Sri Lanka",
  description:
    "Compare local tech prices, use UniMe AI for study help and join verified campus chat. UniMe is in early access for Sri Lankan university students.",
  applicationName: "UniMe",
  manifest: "/site.webmanifest",
  icons: {
    icon: [
      { url: "/favicon.ico", sizes: "48x48" },
      { url: "/icon.svg", type: "image/svg+xml" },
    ],
    apple: [{ url: "/apple-touch-icon.png", sizes: "180x180", type: "image/png" }],
  },
  verification: {
    google: "0P556Yf8txtXavyBZIfdTusdD1SXsMW4bQE91Ejrj7w",
  },
  other: { "page-type": "software", "site-kind": "software" },
  openGraph: {
    title: "UniMe | University Student Platform in Sri Lanka",
    description:
      "Compare local tech prices, use UniMe AI for study help and join verified campus chat. UniMe is in early access for Sri Lankan university students.",
    siteName: "UniMe",
    type: "website",
    locale: "en_LK",
    images: [
      {
        url: "/share.png",
        width: 1200,
        height: 630,
        alt: "UniMe — University student platform in Sri Lanka",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "UniMe | University Student Platform in Sri Lanka",
    description:
      "Compare local tech prices, use UniMe AI for study help and join verified campus chat. UniMe is in early access for Sri Lankan university students.",
    images: ["/share.png"],
  },
};

export const viewport: Viewport = {
  colorScheme: "light dark",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#fafcfb" },
    { media: "(prefers-color-scheme: dark)", color: "#081311" },
  ],
  viewportFit: "cover",
  interactiveWidget: "resizes-content",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html
      lang="en"
      className={`${GeistSans.variable} ${GeistMono.variable}`}
      data-type="software"
      data-radius="round"
      data-buttons="pill"
      data-motion=""
      data-ground="sage"
      suppressHydrationWarning
    >
      <head>
        <meta
          name="google-site-verification"
          content="OfiOqK86JYEhqeGKT4gsEX_eeErwFwav0jKrvhvDq4I"
        />
        <script
          dangerouslySetInnerHTML={{
            __html:
              "(function(){try{var d=document.documentElement;var s=localStorage.getItem('unime-theme');var t=s==='dark'||s==='light'?s:(matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light');d.dataset.theme=t;d.dataset.tone=t;var rm=matchMedia('(prefers-reduced-motion: reduce)').matches;var p=location.pathname;var seen=false;try{seen=sessionStorage.getItem('unime-intro-seen')==='1';}catch(e){}if(!rm&&!seen&&(p==='/'||p==='/index.html')){try{sessionStorage.setItem('unime-intro-seen','1');}catch(e){}d.dataset.intro='active';}}catch(e){}})();",
          }}
        />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(organizationSchema) }}
        />
      </head>
      <body>
        <LiquidLensProvider />
        <IntroReveal />
        {children}
        <SnowOverlay />
        <GhostSignInNudge />
        <ProfileCompletionDrawer />
        <WelcomeModal />
        <CornerBot surveyUrl={SURVEY_URL} whatsappUrl={WHATSAPP_URL} siteUrl={SITE_URL} />
        {process.env.NODE_ENV === "production" && CF_BEACON_TOKEN ? (
          <script
            defer
            src="https://static.cloudflareinsights.com/beacon.min.js"
            data-cf-beacon={JSON.stringify({ token: CF_BEACON_TOKEN })}
          />
        ) : null}
      </body>
    </html>
  );
}
