export type StorePriceFetchResult =
  | { ok: true; priceLkr: number; inStock: boolean; source: "jsonld" | "meta" }
  | { ok: false; error: string };

function parsePriceNumber(raw: unknown): number | null {
  if (typeof raw === "string") {
    // Do not strip arbitrary symbols: "$100" and "100 USD" are not LKR amounts.
    const match = raw.trim().match(/^(?:(?:LKR|Rs\.?)\s*)?(\d{1,3}(?:,\d{3})+|\d+)(?:\.(\d+))?$/i);
    if (!match) return null;
    raw = Number(match[1].replace(/,/g, "") + "." + (match[2] ?? "0"));
  }
  if (typeof raw !== "number" || !Number.isFinite(raw)) return null;
  const rounded = Math.round(raw);
  return rounded >= 50 && rounded <= 5_000_000 ? rounded : null;
}

function parseAvailability(raw: unknown): boolean | null {
  if (typeof raw !== "string") return null;
  const value = raw.trim().toLowerCase()
    .replace(/^https?:\/\/(?:www\.)?schema\.org\//, "")
    .replace(/[\s_-]+/g, "")
    .replace(/\/$/, "");
  if (value === "instock") return true;
  if (["outofstock", "soldout", "discontinued", "unavailable", "preorder", "backorder"].includes(value)) {
    return false;
  }
  return null;
}

function parseOffer(amount: unknown, currency: unknown, availability: unknown) {
  if (typeof currency !== "string" || currency.trim().toUpperCase() !== "LKR") return null;
  const priceLkr = parsePriceNumber(amount);
  const inStock = parseAvailability(availability);
  // An observation must be complete: the DB's stock flag is non-nullable.
  return priceLkr === null || inStock === null ? null : { priceLkr, inStock };
}

function extractOfferFromJsonLd(node: unknown): ReturnType<typeof parseOffer> {
  if (!node || typeof node !== "object") return null;
  if (Array.isArray(node)) {
    for (const entry of node) {
      const offer = extractOfferFromJsonLd(entry);
      if (offer) return offer;
    }
    return null;
  }

  const obj = node as Record<string, unknown>;
  const types = Array.isArray(obj["@type"]) ? obj["@type"] : [obj["@type"]];
  if (types.some((type) => typeof type === "string" && /^(?:https?:\/\/schema\.org\/)?(?:Aggregate)?Offer$/i.test(type))) {
    const offer = parseOffer(obj.price ?? obj.lowPrice, obj.priceCurrency, obj.availability);
    if (offer) return offer;
  }
  return extractOfferFromJsonLd(obj.offers) ?? extractOfferFromJsonLd(obj["@graph"]);
}

export function parseStorePrice(html: string): StorePriceFetchResult {
  const ldRegex = /<script[^>]+type\s*=\s*["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi;
  for (const match of html.matchAll(ldRegex)) {
    try {
      const offer = extractOfferFromJsonLd(JSON.parse(match[1].trim()));
      if (offer) return { ok: true, ...offer, source: "jsonld" };
    } catch {
      // Ignore malformed blocks and look for another complete observation.
    }
  }

  // Attribute order varies. Never pair an og: amount with product: currency.
  const fields = new Map<string, string | null>();
  for (const [tag] of html.matchAll(/<meta\b[^>]*>/gi)) {
    const attributes = new Map<string, string>();
    for (const [, name, , value] of tag.matchAll(/\s(property|name|content)\s*=\s*(["'])(.*?)\2/gi)) {
      attributes.set(name.toLowerCase(), value.trim());
    }
    const key = (attributes.get("property") ?? attributes.get("name"))?.toLowerCase();
    const value = attributes.get("content");
    if (!key || !value) continue;
    // Ambiguous duplicate fields cannot be attributed to one offer.
    fields.set(key, fields.has(key) && fields.get(key) !== value ? null : value);
  }
  for (const prefix of ["product:", "og:"]) {
    const offer = parseOffer(
      fields.get(prefix + "price:amount"),
      fields.get(prefix + "price:currency"),
      fields.get(prefix + "availability")
    );
    if (offer) return { ok: true, ...offer, source: "meta" };
  }
  return {
    ok: false,
    error: "Could not confirm an explicit LKR price and stock status. Check the direct listing or update it manually.",
  };
}

/**
 * Politely fetches a single store product URL and attempts to extract
 * structured JSON-LD (Schema.org Product/Offer) or OpenGraph price metadata.
 */
export async function fetchStorePriceFromUrl(url: string): Promise<StorePriceFetchResult> {
  let parsedUrl: URL;
  try {
    parsedUrl = new URL(url);
    if (parsedUrl.protocol !== "https:" && parsedUrl.protocol !== "http:") {
      return { ok: false, error: "URL must use http or https." };
    }
  } catch {
    return { ok: false, error: "Invalid store URL." };
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 7000);

  try {
    const res = await fetch(parsedUrl.toString(), {
      signal: controller.signal,
      headers: {
        "User-Agent": "UniMePriceCheck/1.0 (+https://uni-me.aw1.workers.dev/marketplace)",
        Accept: "text/html,application/xhtml+xml",
      },
      redirect: "follow",
    });

    if (!res.ok) {
      return { ok: false, error: `Store returned HTTP ${res.status}.` };
    }

    return parseStorePrice(await res.text());
  } catch (err) {
    const msg = err instanceof Error && err.name === "AbortError" ? "Request timed out." : "Could not reach store.";
    return { ok: false, error: msg };
  } finally {
    clearTimeout(timeout);
  }
}
