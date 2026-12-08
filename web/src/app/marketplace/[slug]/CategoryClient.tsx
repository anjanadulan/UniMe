"use client";

import { Search } from "lucide-react";
import { useMemo, useState } from "react";
import ProductCard from "@/components/marketplace/ProductCard";
import type {
  MarketplaceCategoryDTO,
  MarketplaceProductDTO,
  MarketplaceVendorDTO,
} from "@/lib/marketplace/queries";

type SortKey = "popular" | "price_asc" | "price_desc" | "savings";

type SubFilter = {
  id: string;
  label: string;
  keywords: string[];
};

const SUB_FILTERS_BY_CATEGORY: Record<string, SubFilter[]> = {
  "electronics-iot": [
    { id: "mcu", label: "ESP32, Arduino & Pi", keywords: ["esp32", "arduino", "raspberry-pi", "sbc", "microcontroller"] },
    { id: "sensors", label: "Sensors", keywords: ["sensor", "ultrasonic", "temperature", "humidity"] },
    { id: "motors", label: "Motors & Servos", keywords: ["motor", "servo", "driver"] },
    { id: "displays", label: "Displays & Prototyping", keywords: ["display", "oled", "breadboard", "jumper"] },
  ],
  "laptop-accessories": [
    { id: "memory", label: "SSD & Laptop RAM", keywords: ["ssd", "nvme", "ram", "ddr4"] },
    { id: "input", label: "Keyboards & Mice", keywords: ["keyboard", "mouse"] },
    { id: "power", label: "USB-C Hubs & Chargers", keywords: ["usb-c", "hub", "charger", "gan"] },
    { id: "desk", label: "Cooling & Webcams", keywords: ["cooling-pad", "webcam"] },
  ],
  "project-kits-lab": [
    { id: "robotics", label: "Robotics Kits", keywords: ["robotics", "chassis", "4wd"] },
    { id: "testing", label: "Multimeters & Analyzers", keywords: ["multimeter", "logic-analyzer", "testing"] },
    { id: "soldering", label: "Soldering & PCB", keywords: ["soldering", "pcb"] },
    { id: "study", label: "Calculators & Networking", keywords: ["calculator", "casio", "networking", "rj45"] },
  ],
};

export default function CategoryClient({
  category,
  products,
  vendors,
}: {
  category: MarketplaceCategoryDTO;
  products: MarketplaceProductDTO[];
  vendors: MarketplaceVendorDTO[];
}) {
  const [subFilter, setSubFilter] = useState<string>("all");
  const [query, setQuery] = useState("");
  const [vendorFilter, setVendorFilter] = useState<string>("all");
  const [sortBy, setSortBy] = useState<SortKey>("popular");
  const [inStockOnly, setInStockOnly] = useState(false);

  const subFilters = SUB_FILTERS_BY_CATEGORY[category.slug] ?? [];

  const relevantVendors = useMemo(() => {
    const slugs = new Set<string>();
    for (const p of products) {
      for (const o of p.offers) slugs.add(o.vendorSlug);
    }
    return vendors.filter((v) => slugs.has(v.slug));
  }, [products, vendors]);

  const filteredProducts = useMemo(() => {
    const q = query.trim().toLowerCase();
    const activeChip = subFilters.find((f) => f.id === subFilter);

    const list = products.filter((product) => {
      if (vendorFilter !== "all" && !product.offers.some((o) => o.vendorSlug === vendorFilter)) {
        return false;
      }
      if (inStockOnly && product.inStockCount === 0) return false;

      if (activeChip) {
        const tagText = [product.slug, ...product.tags].join(" ").toLowerCase();
        if (!activeChip.keywords.some((kw) => tagText.includes(kw))) {
          return false;
        }
      }

      if (!q) return true;
      const haystack = [
        product.name,
        product.brand ?? "",
        product.shortSpecs,
        ...product.tags,
        ...product.offers.map((o) => o.vendorName),
      ]
        .join(" ")
        .toLowerCase();
      return haystack.includes(q);
    });

    return [...list].sort((a, b) => {
      if (sortBy === "price_asc") {
        return (a.lowestPriceLkr ?? Infinity) - (b.lowestPriceLkr ?? Infinity);
      }
      if (sortBy === "price_desc") {
        return (b.lowestPriceLkr ?? 0) - (a.lowestPriceLkr ?? 0);
      }
      if (sortBy === "savings") {
        return b.savingsLkr - a.savingsLkr;
      }
      if (a.isPopular !== b.isPopular) return a.isPopular ? -1 : 1;
      return a.name.localeCompare(b.name);
    });
  }, [products, vendorFilter, inStockOnly, subFilter, subFilters, query, sortBy]);

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "18px" }}>
      {subFilters.length > 0 && (
        <div className="mkt-chips" role="group" aria-label="Subcategory filter">
          <button
            type="button"
            className="mkt-chip"
            data-active={subFilter === "all"}
            onClick={() => setSubFilter("all")}
          >
            All ({products.length})
          </button>
          {subFilters.map((chip) => (
            <button
              key={chip.id}
              type="button"
              className="mkt-chip"
              data-active={subFilter === chip.id}
              onClick={() => setSubFilter(chip.id)}
            >
              {chip.label}
            </button>
          ))}
        </div>
      )}

      <div className="mkt-toolbar">
        <div style={{ position: "relative" }}>
          <Search
            size={15}
            aria-hidden
            style={{
              position: "absolute",
              left: "13px",
              top: "50%",
              transform: "translateY(-50%)",
              color: "var(--muted)",
              pointerEvents: "none",
            }}
          />
          <input
            type="search"
            enterKeyHint="search"
            className="mkt-input"
            style={{ paddingLeft: "36px" }}
            placeholder={`Search in ${category.shortName}...`}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            aria-label={`Search in ${category.name}`}
          />
        </div>

        <select
          className="mkt-select"
          value={vendorFilter}
          onChange={(e) => setVendorFilter(e.target.value)}
          aria-label="Filter by store"
        >
          <option value="all">All stores ({relevantVendors.length})</option>
          {relevantVendors.map((v) => (
            <option key={v.id} value={v.slug}>
              {v.name} ({v.city})
            </option>
          ))}
        </select>

        <select
          className="mkt-select"
          value={sortBy}
          onChange={(e) => setSortBy(e.target.value as SortKey)}
          aria-label="Sort items"
        >
          <option value="popular">Popular first</option>
          <option value="price_asc">Lowest price first</option>
          <option value="price_desc">Highest price first</option>
          <option value="savings">Biggest store savings</option>
        </select>

        <label className="mkt-check">
          <input
            type="checkbox"
            checked={inStockOnly}
            onChange={(e) => setInStockOnly(e.target.checked)}
          />
          <span>In stock</span>
        </label>
      </div>

      {filteredProducts.length === 0 ? (
        <div className="mkt-empty">
          <p style={{ margin: "0 0 8px", fontWeight: 600, color: "var(--ink)" }}>
            No matching items in {category.shortName}
          </p>
          <p style={{ margin: 0, fontSize: "14px" }}>
            Try clearing your filter chips or search terms.
          </p>
        </div>
      ) : (
        <section className="mkt-grid" aria-label={category.name}>
          {filteredProducts.map((product, index) => (
            <ProductCard key={product.id} product={product} priority={index === 0} />
          ))}
        </section>
      )}
    </div>
  );
}
