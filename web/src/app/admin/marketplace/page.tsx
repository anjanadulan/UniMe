import { ExternalLink, RefreshCw, ShoppingBag, Trash2 } from "lucide-react";
import Link from "next/link";
import { AdminHeading, AdminTable, Badge } from "@/components/admin/AdminData";
import { requireAdminContext } from "@/lib/auth/admin";
import {
  formatLkr,
  formatRelativeChecked,
  getMarketplaceCatalog,
} from "@/lib/marketplace/queries";
import {
  deleteOfferAction,
  syncOfferPriceAction,
  upsertOfferAction,
} from "./actions";
import { placeholders } from "@/lib/placeholders";

const path = "/admin/marketplace";
export const metadata = { title: "Tech Marketplace — Admin" };

export default async function AdminMarketplacePage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | undefined>>;
}) {
  await requireAdminContext(path);
  const [params, catalog] = await Promise.all([searchParams, getMarketplaceCatalog()]);

  const catalogCategories = catalog.categories.filter((c) => c.kind === "catalog");
  const totalOffers = catalog.products.reduce((sum, p) => sum + p.offers.length, 0);
  const inStockOffers = catalog.products.reduce((sum, p) => sum + p.inStockCount, 0);

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "20px" }}>
      <AdminHeading
        title="Tech Marketplace"
        description="Manage Sri Lankan store price catalog, update LKR prices, and run live JSON-LD price sync."
      >
        <Link className="admin-btn" href="/marketplace">
          <ShoppingBag size={15} aria-hidden />
          View live marketplace
        </Link>
      </AdminHeading>

      {params.ok && (
        <div className="account-alert account-alert--ok" role="status">
          {params.ok}
        </div>
      )}
      {params.error && (
        <div className="account-alert account-alert--warn" role="alert">
          {params.error}
        </div>
      )}

      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))",
          gap: "12px",
        }}
      >
        <div className="admin-card" style={{ padding: "16px" }}>
          <div style={{ fontSize: "12px", color: "var(--muted)" }}>Tracked Products</div>
          <div style={{ fontSize: "24px", fontWeight: 700 }}>{catalog.products.length}</div>
        </div>
        <div className="admin-card" style={{ padding: "16px" }}>
          <div style={{ fontSize: "12px", color: "var(--muted)" }}>Sri Lankan Stores</div>
          <div style={{ fontSize: "24px", fontWeight: 700 }}>{catalog.vendors.length}</div>
        </div>
        <div className="admin-card" style={{ padding: "16px" }}>
          <div style={{ fontSize: "12px", color: "var(--muted)" }}>Store Offers</div>
          <div style={{ fontSize: "24px", fontWeight: 700 }}>{totalOffers}</div>
        </div>
        <div className="admin-card" style={{ padding: "16px" }}>
          <div style={{ fontSize: "12px", color: "var(--muted)" }}>In Stock</div>
          <div style={{ fontSize: "24px", fontWeight: 700 }}>
            {totalOffers > 0 ? `${Math.round((inStockOffers / totalOffers) * 100)}%` : "0%"}
          </div>
        </div>
      </div>

      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(320px, 1fr))",
          gap: "16px",
        }}
      >
        <form
          action="/api/admin/marketplace/products"
          method="post"
          encType="multipart/form-data"
          className="admin-card"
          style={{ padding: "18px", display: "flex", flexDirection: "column", gap: "10px" }}
        >
          <h2 style={{ margin: 0, fontSize: "15px" }}>Add / Update Catalog Product</h2>
          <label style={{ display: "flex", flexDirection: "column", gap: "4px", fontSize: "13px" }}>
            Category
            <select name="categoryId" required className="admin-input">
              {catalogCategories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </label>
          <label style={{ display: "flex", flexDirection: "column", gap: "4px", fontSize: "13px" }}>
            Product Name
            <input
              name="name"
              required
              placeholder={placeholders.productName}
              className="admin-input"
            />
          </label>
          <label style={{ display: "flex", flexDirection: "column", gap: "4px", fontSize: "13px" }}>
            Brand (optional)
            <input name="brand" placeholder={placeholders.brand} className="admin-input" />
          </label>
          <label style={{ display: "flex", flexDirection: "column", gap: "4px", fontSize: "13px" }}>
            Upload Product Image (stored in Cloudflare R2 · max 5 MB)
            <input
              name="imageFile"
              type="file"
              accept="image/jpeg,image/png,image/webp,image/avif"
              className="admin-input"
            />
          </label>
          <label style={{ display: "flex", flexDirection: "column", gap: "4px", fontSize: "13px" }}>
            Or Image URL (auto-mirrored to R2 if reachable)
            <input
              name="imageUrl"
              type="url"
              placeholder={placeholders.imageUrl}
              className="admin-input"
            />
          </label>
          <label style={{ display: "flex", flexDirection: "column", gap: "4px", fontSize: "13px" }}>
            Short Specs
            <input
              name="shortSpecs"
              required
              placeholder={placeholders.shortSpecs}
              className="admin-input"
            />
          </label>
          <label style={{ display: "flex", flexDirection: "column", gap: "4px", fontSize: "13px" }}>
            Tags (comma-separated)
            <input name="tags" placeholder={placeholders.tags} className="admin-input" />
          </label>
          <label style={{ display: "inline-flex", alignItems: "center", gap: "8px", fontSize: "13px" }}>
            <input type="checkbox" name="isPopular" defaultChecked />
            Feature as Popular item
          </label>
          <button type="submit" className="admin-btn admin-btn--primary">
            Save product
          </button>
        </form>

        <form
          action={upsertOfferAction}
          className="admin-card"
          style={{ padding: "18px", display: "flex", flexDirection: "column", gap: "10px" }}
        >
          <h2 style={{ margin: 0, fontSize: "15px" }}>Add / Update Store Price Offer</h2>
          <label style={{ display: "flex", flexDirection: "column", gap: "4px", fontSize: "13px" }}>
            Product
            <select name="productId" required className="admin-input">
              {catalog.products.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </label>
          <label style={{ display: "flex", flexDirection: "column", gap: "4px", fontSize: "13px" }}>
            Store
            <select name="vendorId" required className="admin-input">
              {catalog.vendors.map((v) => (
                <option key={v.id} value={v.id}>
                  {v.name} ({v.city})
                </option>
              ))}
            </select>
          </label>
          <label style={{ display: "flex", flexDirection: "column", gap: "4px", fontSize: "13px" }}>
            Price (LKR)
            <input
              name="priceLkr"
              type="number"
              min={50}
              max={5000000}
              required
              placeholder={placeholders.priceLkr}
              className="admin-input"
            />
          </label>
          <label style={{ display: "flex", flexDirection: "column", gap: "4px", fontSize: "13px" }}>
            Direct Store Product URL (needed for live sync)
            <input
              name="productUrl"
              type="url"
              required
              placeholder={placeholders.productUrl}
              className="admin-input"
            />
          </label>
          <label style={{ display: "inline-flex", alignItems: "center", gap: "8px", fontSize: "13px" }}>
            <input type="checkbox" name="inStock" defaultChecked />
            In stock
          </label>
          <button type="submit" className="admin-btn admin-btn--primary">
            Save store price
          </button>
        </form>
      </div>

      <AdminTable
        headers={["Product", "Store", "Price (LKR)", "Status", "Checked", "Actions"]}
        empty={totalOffers === 0 ? "No tracked store offers yet." : undefined}
      >
        {catalog.products.flatMap((product) =>
          product.offers.map((offer) => (
            <tr key={offer.id}>
              <td>
                <div style={{ fontWeight: 600 }}>
                  <Link href={`/marketplace/item/${product.slug}`}>{product.name}</Link>
                </div>
                <div style={{ fontSize: "12px", color: "var(--muted)" }}>
                  {product.categoryShortName}
                </div>
              </td>
              <td>
                <a
                  href={offer.productUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  style={{ display: "inline-flex", alignItems: "center", gap: "4px" }}
                >
                  {offer.vendorName}
                  <ExternalLink size={12} aria-hidden />
                </a>
              </td>
              <td style={{ fontWeight: 600, fontVariantNumeric: "tabular-nums" }}>
                {formatLkr(offer.priceLkr)}
              </td>
              <td>
                <Badge value={offer.inStock === null ? "stock_unknown" : offer.inStock ? "in_stock" : "out_of_stock"} />{" "}
                <Badge value={offer.fetchStatus} />
              </td>
              <td style={{ fontSize: "12.5px", color: "var(--muted)" }}>
                {formatRelativeChecked(offer.lastCheckedAt)}
              </td>
              <td>
                <div style={{ display: "inline-flex", gap: "6px" }}>
                  <form action={syncOfferPriceAction}>
                    <input type="hidden" name="offerId" value={offer.id} />
                    <button
                      type="submit"
                      className="admin-btn"
                      title="Fetch live price from store URL"
                    >
                      <RefreshCw size={13} aria-hidden />
                      Sync
                    </button>
                  </form>
                  <form action={deleteOfferAction}>
                    <input type="hidden" name="offerId" value={offer.id} />
                    <button
                      type="submit"
                      className="admin-btn"
                      title="Delete offer"
                      aria-label={`Delete ${offer.vendorName} offer`}
                    >
                      <Trash2 size={13} aria-hidden />
                    </button>
                  </form>
                </div>
              </td>
            </tr>
          ))
        )}
      </AdminTable>
    </div>
  );
}
