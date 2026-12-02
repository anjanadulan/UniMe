import type { Metadata, Viewport } from "next";
import { GeistSans } from "geist/font/sans";
import { GeistMono } from "geist/font/mono";

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000"),
  title: "UniMe: a platform for university life",
  description:
    "Explore UniMe’s proposed coding support, website and app development, IoT help, computer setup, IT tutoring and student tech marketplace.",
  applicationName: "UniMe",
  other: { "page-type": "software", "site-kind": "software" },
  openGraph: {
    title: "UniMe: a platform for university life",
    description: "In development for Sri Lankan university communities. Registration is not open yet.",
    type: "website",
    locale: "en_LK",
  },
  twitter: { card: "summary" },
};

export const viewport: Viewport = {
  themeColor: "#fafcfb",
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
        <link rel="stylesheet" href="/assets/system.css" />
        <link rel="stylesheet" href="/assets/layout/layout.css" />
        <link rel="stylesheet" href="/assets/motion/motion.css" />
        <link rel="stylesheet" href="/unime.css?v=20" />
      </head>
      <body>
        {children}
      </body>
    </html>
  );
}
