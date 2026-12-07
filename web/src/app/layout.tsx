import type { Metadata, Viewport } from "next";
import { GeistSans } from "geist/font/sans";
import { GeistMono } from "geist/font/mono";

import "@/styles/system.css";
import "@/styles/layout.css";
import "@/styles/motion.css";
import "@/styles/unime.css";
import "@/styles/app-accounts.css";
import { SITE_URL } from "@/lib/seo";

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
        "An early-access student platform for university communities in Sri Lanka, offering live tech price comparison across local stores, UniMe AI study help, and verified campus chat.",
      logo: {
        "@type": "ImageObject",
        url: `${SITE_URL}/icon.svg`,
      },
      image: `${SITE_URL}/share.png`,
      areaServed: {
        "@type": "Country",
        name: "Sri Lanka",
      },
      sameAs: ["https://github.com/anjanadulan/UniMe"],
    },
    {
      "@type": "WebSite",
      "@id": `${SITE_URL}/#website`,
      url: `${SITE_URL}/`,
      name: "UniMe",
      description:
        "Early-access platform for Sri Lankan university students: local electronics price comparison, UniMe AI study support, and verified campus chat.",
      inLanguage: "en",
      publisher: {
        "@id": `${SITE_URL}/#organization`,
      },
    },
  ],
};

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: "UniMe — Sri Lanka Student Platform, AI & IT Support",
  description:
    "Early-access platform for Sri Lankan university students: compare local electronics prices, use UniMe AI for study help, and join verified campus chat.",
  applicationName: "UniMe",
  verification: {
    google: "0P556Yf8txtXavyBZIfdTusdD1SXsMW4bQE91Ejrj7w",
  },
  other: { "page-type": "software", "site-kind": "software" },
  openGraph: {
    title: "UniMe — Sri Lanka Student Platform, AI & IT Support",
    description:
      "Early-access platform for Sri Lankan university students: compare local electronics prices, use UniMe AI for study help, and join verified campus chat.",
    siteName: "UniMe",
    type: "website",
    locale: "en_LK",
    images: [
      {
        url: "/share.png",
        width: 1200,
        height: 630,
        alt: "UniMe — Student platform for university life in Sri Lanka",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "UniMe — Sri Lanka Student Platform, AI & IT Support",
    description:
      "Early-access platform for Sri Lankan university students: compare local electronics prices, use UniMe AI for study help, and join verified campus chat.",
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
              "(function(){try{var d=document.documentElement;var s=localStorage.getItem('unime-theme');var t=s==='dark'||s==='light'?s:(matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light');d.dataset.theme=t;d.dataset.tone=t;}catch(e){}})();",
          }}
        />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(organizationSchema) }}
        />
      </head>
      <body>
        {children}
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
