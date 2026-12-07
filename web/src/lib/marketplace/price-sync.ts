export type StorePriceFetchResult =
  | { ok: true; priceLkr: number; inStock: boolean; source: "jsonld" | "meta" }
  | { ok: false; error: string };

function parsePriceNumber(raw: unknown): number | null {
  if (typeof raw === "number" && Number.isFinite(raw)) {
    const rounded = Math.round(raw);
    return rounded >= 50 && rounded <= 5_000_000 ? rounded : null;
  }
  if (typeof raw === "string") {
    const cleaned = raw.replace(/[^0-9.]/g, "");
    if (!cleaned) return null;
    const parsed = Number.parseFloat(cleaned);
    if (!Number.isFinite(parsed)) return null;
    const rounded = Math.round(parsed);
    return rounded >= 50 && rounded <= 5_000_000 ? rounded : null;
  }
  return null;
}

function parseAvailability(raw: unknown): boolean {
  if (typeof raw !== "string") return true;
  const lower = raw.toLowerCase();
  if (lower.includes("outofstock") || lower.includes("soldout") || lower.includes("discontinued")) {
    return false;
  }
  return true;
}

function extractOfferFromJsonLd(node: unknown): { priceLkr: number; inStock: boolean } | null {
  if (!node || typeof node !== "object") return null;
  if (Array.isArray(node)) {
    for (const item of node) {
      const found = extractOfferFromJsonLd(item);
      if (found) return found;
    }
    return null;
  }

  const obj = node as Record<string, unknown>;
  const typeVal = obj["@type"];
  const types = Array.isArray(typeVal) ? typeVal : [typeVal];

  if (types.some((t) => typeof t === "string" && t.toLowerCase().includes("offer"))) {
    const price = parsePriceNumber(obj.price ?? obj.lowPrice);
    if (price !== null) {
      return { priceLkr: price, inStock: parseAvailability(obj.availability) };
    }
  }

  if (obj.offers) {
    const found = extractOfferFromJsonLd(obj.offers);
    if (found) return found;
  }

  if (obj["@graph"]) {
    const found = extractOfferFromJsonLd(obj["@graph"]);
    if (found) return found;
  }

  return null;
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

    const html = await res.text();

    // 1. Try JSON-LD <script type="application/ld+json">
    const ldRegex = /<script[^>]+type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi;
    let match: RegExpExecArray | null;
    while ((match = ldRegex.exec(html)) !== null) {
      try {
        const parsed = JSON.parse(match[1].trim());
        const offer = extractOfferFromJsonLd(parsed);
        if (offer) {
          return { ok: true, priceLkr: offer.priceLkr, inStock: offer.inStock, source: "jsonld" };
        }
      } catch {
        /* ignore malformed JSON-LD block */
      }
    }

    // 2. Fallback: meta product:price:amount / og:price:amount
    const metaPriceMatch = html.match(
      /<meta[^>]+(?:property|name)=["'](?:product|og):price:amount["'][^>]+content=["']([^"']+)["']/i
    );
    if (metaPriceMatch) {
      const price = parsePriceNumber(metaPriceMatch[1]);
      if (price !== null) {
        const metaAvailMatch = html.match(
          /<meta[^>]+(?:property|name)=["'](?:product|og):availability["'][^>]+content=["']([^"']+)["']/i
        );
        return {
          ok: true,
          priceLkr: price,
          inStock: parseAvailability(metaAvailMatch?.[1]),
          source: "meta",
        };
      }
    }

    return {
      ok: false,
      error: "No structured product price found on that page (link a direct product page, not a search page).",
    };
  } catch (err) {
    const msg = err instanceof Error && err.name === "AbortError" ? "Request timed out." : "Could not reach store.";
    return { ok: false, error: msg };
  } finally {
    clearTimeout(timeout);
  }
}
