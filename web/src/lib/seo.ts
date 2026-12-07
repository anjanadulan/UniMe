export const SITE_URL = (
  process.env.NEXT_PUBLIC_SITE_URL || "https://uni-me.aw1.workers.dev"
).replace(/\/+$/, "");

/**
 * Normalizes whitespace and clamps text cleanly at a word boundary
 * so meta titles and descriptions stay within SERP display limits.
 */
export function clampText(text: string, maxLen: number): string {
  const normalized = text.replace(/\s+/g, " ").trim();
  if (normalized.length <= maxLen) return normalized;
  const sliced = normalized.slice(0, Math.max(0, maxLen - 1));
  const lastSpace = sliced.lastIndexOf(" ");
  const cut = lastSpace > Math.floor(maxLen * 0.5) ? sliced.slice(0, lastSpace) : sliced;
  return `${cut.replace(/[\s,;:\-–—]+$/g, "")}…`;
}

/**
 * Builds a product page title guaranteed to be at most 60 characters.
 */
export function buildProductTitle(name: string): string {
  const cleanName = name.replace(/\s+/g, " ").trim();
  const full = `${cleanName} Price Sri Lanka | UniMe`;
  if (full.length <= 60) return full;

  const compact = `${cleanName} Price LK | UniMe`;
  if (compact.length <= 60) return compact;

  return `${clampText(cleanName, 41)} Price LK | UniMe`;
}

/**
 * Builds a concise product meta description guaranteed to be at most 155 characters.
 */
export function buildProductDescription(params: {
  name: string;
  shortSpecs: string;
  offerCount: number;
  lowestPriceLkr: number | null;
  formattedLowest?: string | null;
}): string {
  const storeWord = params.offerCount === 1 ? "store" : "stores";
  const pricePart = params.formattedLowest ? ` from ${params.formattedLowest}` : "";
  const lead = `Compare ${params.name} prices in Sri Lanka${pricePart} across ${params.offerCount} local tech ${storeWord}.`;
  const specs = params.shortSpecs.replace(/\s+/g, " ").trim();
  const combined = specs ? `${lead} ${specs}` : lead;
  return clampText(combined, 155);
}

/**
 * Builds a category page title guaranteed to be at most 60 characters.
 */
export function buildCategoryTitle(category: {
  name: string;
  shortName: string;
}): string {
  const fullName = category.name.replace(/\s+/g, " ").trim();
  const full = `${fullName} Prices Sri Lanka | UniMe`;
  if (full.length <= 60) return full;

  const shortName = category.shortName.replace(/\s+/g, " ").trim();
  const shortFull = `${shortName} Prices Sri Lanka | UniMe`;
  if (shortFull.length <= 60) return shortFull;

  return `${clampText(shortName, 41)} Prices LK | UniMe`;
}

/**
 * Escapes reserved XML characters in sitemap values.
 */
export function xmlEscape(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}
