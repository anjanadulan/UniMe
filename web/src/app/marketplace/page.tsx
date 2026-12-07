import type { Metadata } from "next";
import Link from "next/link";
import AccountShell from "@/components/AccountShell";
import { getOptionalAuthenticatedContext } from "@/lib/auth/session";
import { getMarketplaceCatalog } from "@/lib/marketplace/queries";
import "@/styles/marketplace.css";
import MarketplaceClient from "./MarketplaceClient";

export const metadata: Metadata = {
  title: "Tech Marketplace — Compare Sri Lanka Electronics & PC Prices | UniMe",
  description:
    "Browse Sri Lankan prices by category: Electronics & IoT Components, Laptop & Desktop Accessories, Project Kits & Lab Gear, and Campus Buy & Sell.",
  alternates: {
    canonical: "/marketplace",
  },
};

export const dynamic = "force-dynamic";

export default async function MarketplacePage() {
  const [authCtx, catalog] = await Promise.all([
    getOptionalAuthenticatedContext().catch(() => null),
    getMarketplaceCatalog(),
  ]);

  const profile = authCtx?.profile;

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
      <MarketplaceClient
        categories={catalog.categories}
        vendors={catalog.vendors}
        products={catalog.products}
      />
    </AccountShell>
  );
}
