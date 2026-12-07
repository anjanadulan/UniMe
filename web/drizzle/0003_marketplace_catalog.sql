CREATE TABLE IF NOT EXISTS public.marketplace_categories (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text NOT NULL UNIQUE,
  name text NOT NULL,
  short_name text NOT NULL,
  description text NOT NULL,
  kind text NOT NULL DEFAULT 'catalog' CHECK (kind IN ('catalog', 'p2p')),
  sort_order integer NOT NULL DEFAULT 0,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.catalog_vendors (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text NOT NULL UNIQUE,
  name text NOT NULL,
  website_url text NOT NULL,
  city text NOT NULL DEFAULT 'Colombo',
  specialty text NOT NULL DEFAULT 'electronics' CHECK (specialty IN ('electronics', 'accessories', 'both')),
  parser_type text NOT NULL DEFAULT 'jsonld' CHECK (parser_type IN ('jsonld', 'woocommerce', 'shopify', 'manual')),
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.catalog_products (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  category_id uuid NOT NULL REFERENCES public.marketplace_categories(id) ON DELETE RESTRICT,
  slug text NOT NULL UNIQUE,
  name text NOT NULL,
  brand text,
  short_specs text NOT NULL,
  tags text[] NOT NULL DEFAULT '{}'::text[],
  is_popular boolean NOT NULL DEFAULT false,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_catalog_products_category
  ON public.catalog_products (category_id, is_popular);

CREATE INDEX IF NOT EXISTS idx_catalog_products_active
  ON public.catalog_products (is_active);

CREATE TABLE IF NOT EXISTS public.catalog_offers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id uuid NOT NULL REFERENCES public.catalog_products(id) ON DELETE CASCADE,
  vendor_id uuid NOT NULL REFERENCES public.catalog_vendors(id) ON DELETE CASCADE,
  product_url text NOT NULL,
  price_lkr integer NOT NULL CHECK (price_lkr > 0),
  in_stock boolean NOT NULL DEFAULT true,
  fetch_status text NOT NULL DEFAULT 'manual' CHECK (fetch_status IN ('ok', 'manual', 'stale', 'error')),
  last_checked_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS uq_catalog_offers_product_vendor
  ON public.catalog_offers (product_id, vendor_id);

CREATE INDEX IF NOT EXISTS idx_catalog_offers_product_price
  ON public.catalog_offers (product_id, price_lkr);
