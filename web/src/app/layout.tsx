import type { Metadata, Viewport } from "next";
import { GeistSans } from "geist/font/sans";
import { GeistMono } from "geist/font/mono";
import { Analytics } from "@vercel/analytics/next";

import "@/styles/system.css";
import "@/styles/layout.css";
import "@/styles/motion.css";
import "@/styles/unime.css";

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL || "https://uni-me.vercel.app";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: "UniMe: a platform for university life",
  description:
    "Vote which campus IT services and student tech marketplace features UniMe launches first for Sri Lankan university students.",
  applicationName: "UniMe",
  alternates: {
    canonical: "/",
  },
  other: { "page-type": "software", "site-kind": "software" },
  openGraph: {
    title: "UniMe — A platform for university life",
    description:
      "Vote which campus IT services and student tech marketplace features launch first (~3 min). For Sri Lankan university students.",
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
    title: "UniMe — A platform for university life",
    description:
      "Vote which campus IT services and student tech marketplace features launch first (~3 min).",
    images: ["/share.png"],
  },
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#fafcfb" },
    { media: "(prefers-color-scheme: dark)", color: "#081311" },
  ],
  viewportFit: "cover",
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
              "(function(){try{var s=localStorage.getItem('unime-theme');var t=s==='dark'||s==='light'?s:(matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light');document.documentElement.dataset.theme=t;document.documentElement.dataset.tone=t;}catch(e){}})();",
          }}
        />
      </head>
      <body>
        {children}
        <Analytics />
      </body>
    </html>
  );
}
