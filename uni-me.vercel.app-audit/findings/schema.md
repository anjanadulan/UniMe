# Schema / Structured Data

Score: 90/100.

- Organization, WebSite, WebApplication, ItemList and FAQPage parsed on the homepage

## Canonical host is duplicated across files

Root metadata uses a configurable site URL. Schema identifiers, the sitemap and robots use the current Vercel hostname directly.

Derive them from one host or check consistency on deployment. Maintain the existing entities.

Verify: Compare all emitted URLs and validate changed JSON-LD.

[layout.tsx](../../web/src/app/layout.tsx) · [sitemap.xml](../raw/sitemap.xml) · [homepage.json](../raw/homepage.json)
