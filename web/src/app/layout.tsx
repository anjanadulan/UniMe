import type { Metadata, Viewport } from "next";
import { GeistSans } from "geist/font/sans";
import { GeistMono } from "geist/font/mono";
import { Analytics } from "@vercel/analytics/next";
import IntroReveal from "@/components/IntroReveal";

import "@/styles/system.css";
import "@/styles/layout.css";
import "@/styles/motion.css";
import "@/styles/unime.css";
import "@/styles/app-accounts.css";

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL || "https://uni-me.vercel.app";

const organizationSchema = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "Organization",
      "@id": "https://uni-me.vercel.app/#organization",
      name: "UniMe",
      url: "https://uni-me.vercel.app/",
      description:
        "A student platform in early development for university communities in Sri Lanka, starting with campus IT support and a student tech marketplace.",
      logo: {
        "@type": "ImageObject",
        url: "https://uni-me.vercel.app/icon.svg",
      },
      image: "https://uni-me.vercel.app/share.png",
      areaServed: {
        "@type": "Country",
        name: "Sri Lanka",
      },
      sameAs: ["https://github.com/anjanadulan/UniMe"],
    },
    {
      "@type": "WebSite",
      "@id": "https://uni-me.vercel.app/#website",
      url: "https://uni-me.vercel.app/",
      name: "UniMe",
      description:
        "Pre-launch campus pilot for Sri Lankan university students: coding support, IoT help, IT tutoring, and a student tech marketplace.",
      inLanguage: "en",
      publisher: {
        "@id": "https://uni-me.vercel.app/#organization",
      },
    },
  ],
};

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: "UniMe — Sri Lanka University Tech Marketplace & IT Support",
  description:
    "Pre-launch campus pilot for Sri Lankan university students: coding support, IoT help, IT tutoring, and a student tech marketplace. Vote in our 3-minute survey.",
  applicationName: "UniMe",
  alternates: {
    canonical: "/",
  },
  verification: {
    google: "OfiOqK86JYEhqeGKT4gsEX_eeErwFwav0jKrvhvDq4I",
  },
  other: { "page-type": "software", "site-kind": "software" },
  openGraph: {
    title: "UniMe — Sri Lanka University Tech Marketplace & IT Support",
    description:
      "Pre-launch campus pilot for Sri Lankan university students: coding support, IoT help, IT tutoring, and a student tech marketplace (~3 min survey).",
    url: "/",
    siteName: "UniMe",
    type: "website",
    locale: "en_LK",
    images: [
      {
        url: "/share.png",
        width: 1200,
        height: 630,
        alt: "UniMe — Campus pilot for Sri Lankan university students",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "UniMe — Sri Lanka University Tech Marketplace & IT Support",
    description:
      "Pre-launch campus pilot for Sri Lankan university students: coding support, IoT help, IT tutoring, and a student tech marketplace.",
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
        <script
          dangerouslySetInnerHTML={{
            __html:
              "(function(){try{var d=document.documentElement;var s=localStorage.getItem('unime-theme');var t=s==='dark'||s==='light'?s:(matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light');d.dataset.theme=t;d.dataset.tone=t;var rm=matchMedia('(prefers-reduced-motion: reduce)').matches;var p=location.pathname;if(!rm&&(p==='/'||p==='/index.html')){d.dataset.intro='active';}}catch(e){}})();",
          }}
        />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(organizationSchema) }}
        />
      </head>
      <body>
        <IntroReveal />
        {children}
        <Analytics />
      </body>
    </html>
  );
}
