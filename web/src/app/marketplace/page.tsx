import type { Metadata } from "next";
import Link from "next/link";
import AccountShell from "@/components/AccountShell";
import { getOptionalAuthenticatedContext } from "@/lib/auth/session";
import { getMarketplaceCatalog } from "@/lib/marketplace/queries";
import { SITE_URL } from "@/lib/seo";
import "@/styles/marketplace.css";
import MarketplaceClient from "./MarketplaceClient";

const HUB_TITLE = "Tech Marketplace — Sri Lanka Electronics Prices | UniMe";
const HUB_DESCRIPTION =
  "Compare Sri Lankan electronics, IoT components, laptop accessories, and lab gear prices across local stores on UniMe Tech Marketplace.";

export const metadata: Metadata = {
  title: HUB_TITLE,
  description: HUB_DESCRIPTION,
  alternates: {
    canonical: "/marketplace",
  },
  openGraph: {
    title: HUB_TITLE,
    description: HUB_DESCRIPTION,
    url: "/marketplace",
    siteName: "UniMe",
    type: "website",
    locale: "en_LK",
    images: [
      {
        url: "/share.png",
        width: 1200,
        height: 630,
        alt: "UniMe Tech Marketplace — Sri Lanka Electronics Prices",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: HUB_TITLE,
    description: HUB_DESCRIPTION,
    images: ["/share.png"],
  },
};

export const dynamic = "force-dynamic";

export default async function MarketplacePage() {
  const [authCtx, catalog] = await Promise.all([
    getOptionalAuthenticatedContext().catch(() => null),
    getMarketplaceCatalog(),
  ]);

  const profile = authCtx?.profile;
  const indexableCategories = catalog.categories.filter((c) => c.kind !== "p2p");
  const marketplaceSchema = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "CollectionPage",
        "@id": `${SITE_URL}/marketplace#collection`,
        name: "UniMe Tech Marketplace",
        description: HUB_DESCRIPTION,
        url: `${SITE_URL}/marketplace`,
        isPartOf: { "@id": `${SITE_URL}/#website` },
        mainEntity: {
          "@type": "ItemList",
          itemListElement: indexableCategories.map((cat, idx) => ({
            "@type": "ListItem",
            position: idx + 1,
            name: cat.name,
            url: `${SITE_URL}/marketplace/${cat.slug}`,
          })),
        },
      },
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          {
            "@type": "ListItem",
            position: 1,
            name: "Home",
            item: `${SITE_URL}/`,
          },
          {
            "@type": "ListItem",
            position: 2,
            name: "Marketplace",
            item: `${SITE_URL}/marketplace`,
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
        dangerouslySetInnerHTML={{ __html: JSON.stringify(marketplaceSchema) }}
      />
      <MarketplaceClient
        categories={catalog.categories}
        vendors={catalog.vendors}
        products={catalog.products}
      />
    </AccountShell>
  );
}
