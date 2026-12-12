// Run offline: node --import tsx --test scripts/marketplace-regression.test.ts
import assert from "node:assert/strict";
import test from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import ProductCard from "../src/components/marketplace/ProductCard";
import {
  prepareCatalogImage,
  readCatalogBody,
  readCatalogProductForm,
} from "../src/lib/marketplace/image-upload";
import { matchProductCard, summarizeOffers } from "../src/lib/marketplace/offers";
import { parseStorePrice } from "../src/lib/marketplace/price-sync";
import type { MarketplaceOfferDTO, MarketplaceProductDTO } from "../src/lib/marketplace/queries";

function listing(priceCurrency?: string, availability?: string, price = "1,490.00") {
  const offers = { "@type": "Offer", price, priceCurrency, availability };
  const data = JSON.stringify({ "@graph": [{ "@type": "Product", offers }] });
  return parseStorePrice('<script type="application/ld+json">' + data + "</script>");
}

test("sync requires an explicit LKR amount and known stock on the offer", () => {
  assert.deepEqual(listing("lkr", "https://schema.org/InStock"), {
    ok: true, priceLkr: 1490, inStock: true, source: "jsonld",
  });
  for (const status of ["out of stock", "OutOfStock", "sold-out", "https://schema.org/Discontinued"]) {
    assert.deepEqual(listing("LKR", status), {
      ok: true, priceLkr: 1490, inStock: false, source: "jsonld",
    });
  }
  assert.equal(listing("USD", "InStock").ok, false);
  assert.equal(listing(undefined, "InStock").ok, false);
  assert.equal(listing("LKR", "InStock", "100 USD").ok, false);
  assert.equal(listing("LKR").ok, false);
  assert.equal(listing("LKR", "call store").ok, false);
});

test("meta attributes may be reordered, but price and currency must stay together", () => {
  const fields = [
    '<meta content="700" property="product:price:amount">',
    '<meta property="product:price:currency" content="LKR">',
    '<meta name="product:availability" content="out of stock">',
  ].join("");
  assert.deepEqual(parseStorePrice(fields), { ok: true, priceLkr: 700, inStock: false, source: "meta" });
  assert.equal(parseStorePrice(fields.replace("LKR", "USD")).ok, false);
  assert.equal(parseStorePrice(fields.replace("product:price:currency", "og:price:currency")).ok, false);
  assert.equal(parseStorePrice(fields.replace("product:availability", "description")).ok, false);
});

function offer(
  vendor: string,
  priceLkr: number,
  inStock: boolean | null,
  verificationState: MarketplaceOfferDTO["verificationState"]
): MarketplaceOfferDTO {
  return {
    id: vendor, vendorId: vendor, vendorName: vendor, vendorSlug: vendor, vendorCity: "",
    vendorWebsite: "https://store.example/", productUrl: "https://store.example/item",
    priceLkr, inStock, verificationState, fetchStatus: inStock === null ? "error" : "manual",
    isExactListing: verificationState !== "unverified", lastCheckedAt: "2026-12-01T00:00:00Z",
  };
}

const product: MarketplaceProductDTO = {
  id: "p", name: "USB hub", slug: "usb-hub", brand: null, imageUrl: null, shortSpecs: "4 ports",
  tags: [], isPopular: false, categoryId: "cat", categoryName: "Accessories",
  categoryShortName: "Hubs", categorySlug: "laptop-accessories",
  ...summarizeOffers([
    offer("Alpha", 900, false, "verified"),
    offer("Beta", 800, true, "stale"),
    offer("Gamma", 650, true, "unverified"),
    offer("Delta", 450, null, "unverified"),
  ]),
};

test("store, stock and vendor search must all match the same offer", () => {
  assert.equal(matchProductCard(product, { vendorFilter: "Alpha", inStockOnly: true }), null);
  assert.equal(matchProductCard(product, { vendorFilter: "Delta", inStockOnly: true }), null);
  assert.equal(matchProductCard(product, { vendorFilter: "Alpha", query: "beta" }), null);
  const beta = matchProductCard(product, { query: "beta" });
  assert.equal(beta?.bestOffer?.vendorName, "Beta");
  assert.equal(beta?.lowestPriceLkr, 800);
  assert.equal(beta?.savingsLkr, 0);
  assert.equal(product.offers.length, 4);
});

test("card labels and the sort price follow the same verified or snapshot offer", () => {
  const render = (card: MarketplaceProductDTO) => renderToStaticMarkup(createElement(ProductCard, { product: card }));
  const original = render(product);
  assert.match(original, /Verified .* Alpha/);
  assert.match(original, />Rs\. 900</);
  assert.match(original, />Out of stock</);
  const filtered = matchProductCard(product, { inStockOnly: true });
  assert.ok(filtered);
  assert.equal(filtered.lowestPriceLkr, 650);
  assert.equal(filtered.savingsLkr, 150);
  assert.equal(filtered.verifiedLowestPriceLkr, null);
  const available = render(filtered);
  assert.match(available, /Snapshot .* Gamma/);
  assert.match(available, />~Rs\. 650</);
  assert.match(available, />In stock</);
  assert.match(render({ ...product, ...summarizeOffers([]) }), /Price N\/A/);
});

function productRequest(image: File) {
  const data = new FormData();
  data.set("name", "USB hub");
  data.set("imageFile", image);
  return new Request("https://app.example/api/admin/marketplace/products", { method: "POST", body: data });
}

const maxImage = 5 * 1024 * 1024;
const png = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=", "base64");

test("multipart transport allows a 5 MiB photo and a browser's empty file input", async () => {
  const image = new File([png, new Uint8Array(maxImage - png.length)], "hub.png", { type: "image/png" });
  const data = await readCatalogProductForm(productRequest(image));
  const file = data.get("imageFile");
  assert.ok(file instanceof File);
  assert.equal(file.size, maxImage);
  const saved = await prepareCatalogImage("hub", file, file.type);
  const replacement = await prepareCatalogImage("hub", new Blob([png]), file.type);
  assert.notEqual(saved.objectKey, replacement.objectKey);
  assert.match(saved.objectKey, /^catalog\/hub-[a-f0-9]+\.png$/);
  const empty = await readCatalogProductForm(productRequest(new File([], "", { type: "application/octet-stream" })));
  assert.equal(empty.get("name"), "USB hub");
});

test("photo size, signatures and streamed body limits are enforced separately", async () => {
  const tooBig = new Blob([new Uint8Array(maxImage + 1)]);
  await assert.rejects(prepareCatalogImage("hub", tooBig, "image/png"), /5 MB/);
  await assert.rejects(prepareCatalogImage("hub", new Blob([png]), "image/jpeg"), /valid JPEG/);
  await assert.rejects(readCatalogBody(new Response(new Uint8Array(9)), 8), /too large/);
});
