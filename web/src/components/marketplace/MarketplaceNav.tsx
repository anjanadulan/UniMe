import { Cpu, LayoutGrid, Laptop, Store, Wrench } from "lucide-react";
import Link from "next/link";
import type { MarketplaceCategoryDTO } from "@/lib/marketplace/queries";

export function CategoryGlyph({ slug, size = 16 }: { slug: string; size?: number }) {
  if (slug === "electronics-iot") return <Cpu size={size} aria-hidden />;
  if (slug === "laptop-accessories") return <Laptop size={size} aria-hidden />;
  if (slug === "project-kits-lab") return <Wrench size={size} aria-hidden />;
  if (slug === "campus-p2p") return <Store size={size} aria-hidden />;
  return <LayoutGrid size={size} aria-hidden />;
}

export default function MarketplaceNav({
  categories,
  activeSlug,
  totalCount,
}: {
  categories: MarketplaceCategoryDTO[];
  activeSlug: string;
  totalCount: number;
}) {
  return (
    <nav className="mkt-tabs" aria-label="Marketplace sections">
      <Link
        href="/marketplace"
        className="mkt-tab"
        data-active={activeSlug === "hub"}
      >
        <LayoutGrid size={15} aria-hidden />
        <span>Overview</span>
        <span className="mkt-tab__count">{totalCount}</span>
      </Link>

      {categories.map((cat) => (
        <Link
          key={cat.id}
          href={`/marketplace/${cat.slug}`}
          className="mkt-tab"
          data-active={activeSlug === cat.slug}
        >
          <CategoryGlyph slug={cat.slug} size={15} />
          <span>{cat.shortName}</span>
          <span className="mkt-tab__count">
            {cat.kind === "p2p" ? "v1.1" : cat.productCount}
          </span>
        </Link>
      ))}
    </nav>
  );
}
