"use client";

import { ArrowUpRight } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { formatLkr, type MarketplaceProductDTO } from "@/lib/marketplace/queries";

type VisualVariant =
  | "mcu"
  | "sensor"
  | "motor"
  | "memory"
  | "input"
  | "power"
  | "instrument"
  | "calculator";

function pickVisualVariant(product: MarketplaceProductDTO): VisualVariant {
  const hay = [product.slug, ...product.tags].join(" ").toLowerCase();
  if (hay.includes("calculator") || hay.includes("casio")) return "calculator";
  if (
    hay.includes("multimeter") ||
    hay.includes("soldering") ||
    hay.includes("logic-analyzer") ||
    hay.includes("crimper") ||
    hay.includes("networking")
  ) {
    return "instrument";
  }
  if (hay.includes("ssd") || hay.includes("nvme") || hay.includes("ram") || hay.includes("ddr4")) {
    return "memory";
  }
  if (hay.includes("keyboard") || hay.includes("mouse")) return "input";
  if (
    hay.includes("hub") ||
    hay.includes("charger") ||
    hay.includes("gan") ||
    hay.includes("webcam") ||
    hay.includes("cooling")
  ) {
    return "power";
  }
  if (hay.includes("motor") || hay.includes("servo") || hay.includes("chassis") || hay.includes("4wd")) {
    return "motor";
  }
  if (hay.includes("sensor") || hay.includes("oled") || hay.includes("display")) {
    return "sensor";
  }
  return "mcu";
}

function pickStageTone(categorySlug: string): "iot" | "pc" | "lab" {
  if (categorySlug === "laptop-accessories") return "pc";
  if (categorySlug === "project-kits-lab") return "lab";
  return "iot";
}

function HardwareArtwork({ variant }: { variant: VisualVariant }) {
  switch (variant) {
    case "mcu":
      return (
        <svg viewBox="0 0 220 136" className="mkt-art-svg" aria-hidden="true">
          <rect x="34" y="28" width="152" height="80" rx="10" fill="currentColor" fillOpacity="0.12" stroke="currentColor" strokeWidth="2" />
          <rect x="26" y="54" width="16" height="28" rx="4" fill="currentColor" fillOpacity="0.28" stroke="currentColor" strokeWidth="1.8" />
          <rect x="82" y="46" width="44" height="44" rx="6" fill="currentColor" fillOpacity="0.22" stroke="currentColor" strokeWidth="2" />
          <circle cx="93" cy="57" r="2.5" fill="currentColor" />
          <path d="M144 52h24v32h-24z" fill="none" stroke="currentColor" strokeWidth="1.6" strokeDasharray="3 2" />
          <path d="M150 60h12M150 68h12M150 76h8" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
          {[48, 60, 72, 84, 96, 108, 120, 132, 144, 156, 168].map((x) => (
            <g key={x}>
              <line x1={x} y1="20" x2={x} y2="33" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" />
              <line x1={x} y1="103" x2={x} y2="116" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" />
            </g>
          ))}
        </svg>
      );
    case "sensor":
      return (
        <svg viewBox="0 0 220 136" className="mkt-art-svg" aria-hidden="true">
          <rect x="38" y="32" width="144" height="66" rx="10" fill="currentColor" fillOpacity="0.12" stroke="currentColor" strokeWidth="2" />
          <circle cx="78" cy="65" r="21" fill="currentColor" fillOpacity="0.2" stroke="currentColor" strokeWidth="2" />
          <circle cx="78" cy="65" r="11" fill="none" stroke="currentColor" strokeWidth="1.6" strokeDasharray="2 2" />
          <circle cx="142" cy="65" r="21" fill="currentColor" fillOpacity="0.2" stroke="currentColor" strokeWidth="2" />
          <circle cx="142" cy="65" r="11" fill="none" stroke="currentColor" strokeWidth="1.6" strokeDasharray="2 2" />
          {[92, 104, 116, 128].map((x) => (
            <line key={x} x1={x} y1="98" x2={x} y2="118" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" />
          ))}
        </svg>
      );
    case "motor":
      return (
        <svg viewBox="0 0 220 136" className="mkt-art-svg" aria-hidden="true">
          <rect x="52" y="34" width="116" height="68" rx="14" fill="currentColor" fillOpacity="0.13" stroke="currentColor" strokeWidth="2" />
          <circle cx="88" cy="68" r="20" fill="currentColor" fillOpacity="0.22" stroke="currentColor" strokeWidth="2" />
          <circle cx="88" cy="68" r="6" fill="currentColor" />
          <circle cx="140" cy="68" r="14" fill="none" stroke="currentColor" strokeWidth="2" strokeDasharray="4 3" />
          <rect x="32" y="61" width="20" height="14" rx="4" fill="currentColor" fillOpacity="0.28" stroke="currentColor" strokeWidth="1.8" />
          <rect x="168" y="61" width="20" height="14" rx="4" fill="currentColor" fillOpacity="0.28" stroke="currentColor" strokeWidth="1.8" />
        </svg>
      );
    case "memory":
      return (
        <svg viewBox="0 0 220 136" className="mkt-art-svg" aria-hidden="true">
          <rect x="26" y="42" width="168" height="50" rx="7" fill="currentColor" fillOpacity="0.13" stroke="currentColor" strokeWidth="2" />
          {[42, 78, 114, 150].map((x) => (
            <rect key={x} x={x} y="51" width="26" height="26" rx="3" fill="currentColor" fillOpacity="0.24" stroke="currentColor" strokeWidth="1.7" />
          ))}
          <path d="M36 92v8h64v-8M112 92v8h72v-8" stroke="currentColor" strokeWidth="2" />
        </svg>
      );
    case "input":
      return (
        <svg viewBox="0 0 220 136" className="mkt-art-svg" aria-hidden="true">
          <rect x="28" y="38" width="164" height="64" rx="11" fill="currentColor" fillOpacity="0.13" stroke="currentColor" strokeWidth="2" />
          {[40, 60, 80, 100, 120, 140, 160].map((x) => (
            <rect key={`r1-${x}`} x={x} y="49" width="14" height="12" rx="2.5" fill="currentColor" fillOpacity="0.24" />
          ))}
          {[40, 60, 80, 100, 120, 140, 160].map((x) => (
            <rect key={`r2-${x}`} x={x} y="65" width="14" height="12" rx="2.5" fill="currentColor" fillOpacity="0.24" />
          ))}
          <rect x="66" y="81" width="88" height="11" rx="3" fill="currentColor" fillOpacity="0.32" />
        </svg>
      );
    case "power":
      return (
        <svg viewBox="0 0 220 136" className="mkt-art-svg" aria-hidden="true">
          <rect x="46" y="34" width="128" height="68" rx="16" fill="currentColor" fillOpacity="0.13" stroke="currentColor" strokeWidth="2" />
          <rect x="66" y="54" width="22" height="10" rx="5" fill="currentColor" fillOpacity="0.3" stroke="currentColor" strokeWidth="1.6" />
          <rect x="98" y="54" width="22" height="10" rx="5" fill="currentColor" fillOpacity="0.3" stroke="currentColor" strokeWidth="1.6" />
          <rect x="130" y="52" width="24" height="14" rx="3" fill="currentColor" fillOpacity="0.24" stroke="currentColor" strokeWidth="1.6" />
          <path d="M112 73l-7 11h9l-4 10 11-13h-9l4-8z" fill="currentColor" />
        </svg>
      );
    case "calculator":
      return (
        <svg viewBox="0 0 220 136" className="mkt-art-svg" aria-hidden="true">
          <rect x="68" y="16" width="84" height="104" rx="12" fill="currentColor" fillOpacity="0.13" stroke="currentColor" strokeWidth="2" />
          <rect x="80" y="28" width="60" height="22" rx="4" fill="currentColor" fillOpacity="0.26" stroke="currentColor" strokeWidth="1.6" />
          {[58, 74, 90, 104].map((y) =>
            [80, 96, 112, 128].map((x) => (
              <rect key={`${x}-${y}`} x={x} y={y} width="11" height="9" rx="2" fill="currentColor" fillOpacity="0.25" />
            ))
          )}
        </svg>
      );
    case "instrument":
      return (
        <svg viewBox="0 0 220 136" className="mkt-art-svg" aria-hidden="true">
          <rect x="64" y="18" width="92" height="100" rx="14" fill="currentColor" fillOpacity="0.13" stroke="currentColor" strokeWidth="2" />
          <rect x="78" y="30" width="64" height="22" rx="4" fill="currentColor" fillOpacity="0.24" stroke="currentColor" strokeWidth="1.6" />
          <circle cx="110" cy="80" r="19" fill="currentColor" fillOpacity="0.2" stroke="currentColor" strokeWidth="2" />
          <line x1="110" y1="80" x2="121" y2="69" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" />
          <circle cx="92" cy="107" r="3.5" fill="currentColor" />
          <circle cx="110" cy="107" r="3.5" fill="currentColor" />
          <circle cx="128" cy="107" r="3.5" fill="currentColor" />
        </svg>
      );
  }
}

function buildResponsiveSrcSet(imageUrl: string): string | undefined {
  if (!imageUrl.includes("-960.webp")) return undefined;
  const smallUrl = imageUrl.replace("-960.webp", "-480.webp");
  return `${smallUrl} 480w, ${imageUrl} 960w`;
}

export function ProductVisual({
  product,
  large = false,
  priority = false,
}: {
  product: MarketplaceProductDTO;
  large?: boolean;
  priority?: boolean;
}) {
  const [imgFailed, setImgFailed] = useState(false);
  const showImage = Boolean(product.imageUrl && !imgFailed);
  const tone = pickStageTone(product.categorySlug);
  const variant = pickVisualVariant(product);
  const isPriority = Boolean(priority || large);
  const srcSet = product.imageUrl ? buildResponsiveSrcSet(product.imageUrl) : undefined;
  const sizes = large
    ? "(max-width: 900px) 100vw, 60vw"
    : "(max-width: 640px) 92vw, (max-width: 1024px) 45vw, 300px";

  return (
    <div
      className={`mkt-stage mkt-stage--${tone} ${showImage ? "mkt-stage--photo" : ""} ${
        large ? "mkt-stage--lg" : ""
      }`}
    >
      <div className="mkt-stage__badges">
        {product.isPopular ? (
          <span className="mkt-pill mkt-pill--accent">Popular</span>
        ) : product.brand ? (
          <span className="mkt-pill">{product.brand}</span>
        ) : (
          <span />
        )}
        {product.savingsLkr >= 100 && (
          <span className="mkt-pill mkt-pill--save">
            Save {formatLkr(product.savingsLkr)}
          </span>
        )}
      </div>

      {showImage ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={product.imageUrl!}
          srcSet={srcSet}
          sizes={srcSet ? sizes : undefined}
          alt={product.name}
          className="mkt-stage__img"
          width={large ? 960 : 480}
          height={large ? 540 : 315}
          loading={isPriority ? "eager" : "lazy"}
          decoding="async"
          fetchPriority={isPriority ? "high" : undefined}
          onError={() => setImgFailed(true)}
        />
      ) : (
        <div className="mkt-stage__art">
          <HardwareArtwork variant={variant} />
        </div>
      )}
    </div>
  );
}

export default function ProductCard({
  product,
  priority = false,
}: {
  product: MarketplaceProductDTO;
  priority?: boolean;
}) {
  const href = `/marketplace/item/${product.slug}`;
  const bestOffer = product.offers.find((o) => o.inStock) ?? product.offers[0];

  return (
    <article className="mkt-pcard">
      <Link href={href} className="mkt-pcard__media" aria-label={product.name}>
        <ProductVisual product={product} priority={priority} />
      </Link>

      <div className="mkt-pcard__body">
        <div className="mkt-pcard__meta">
          <span className="mkt-pcard__cat">{product.categoryShortName}</span>
          <span className="mkt-pcard__stock">
            <span
              className={`mkt-dot ${product.inStockCount > 0 ? "" : "mkt-dot--oos"}`}
            />
            {product.inStockCount > 0
              ? `${product.inStockCount}/${product.offers.length} in stock`
              : "Check stock"}
          </span>
        </div>

        <h3 className="mkt-pcard__title">
          <Link href={href}>{product.name}</Link>
        </h3>

        <p className="mkt-pcard__specs">{product.shortSpecs}</p>

        <div className="mkt-pcard__footer">
          <div className="mkt-pcard__price-wrap">
            <span className="mkt-pcard__from">
              {product.hasVerifiedOffers
                ? bestOffer
                  ? `Verified · ${bestOffer.vendorName}`
                  : "Verified listing"
                : bestOffer
                  ? `Snapshot · ${bestOffer.vendorName}`
                  : "Tracked price"}
            </span>
            <strong className="mkt-pcard__price">
              {product.hasVerifiedOffers && product.verifiedLowestPriceLkr !== null
                ? formatLkr(product.verifiedLowestPriceLkr)
                : product.lowestPriceLkr !== null
                  ? `~${formatLkr(product.lowestPriceLkr)}`
                  : "Price N/A"}
            </strong>
          </div>

          <Link href={href} className="mkt-pcard__cta">
            <span>Compare</span>
            <ArrowUpRight size={15} aria-hidden />
          </Link>
        </div>
      </div>
    </article>
  );
}
