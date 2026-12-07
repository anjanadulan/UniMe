# Technical SEO

Score: 85/100.

- Two discoverable HTTP 200 HTML pages and one correct public sitemap entry

- HTTPS redirect and intentional noindex on login

## Google indexing is unverified

No official hostname appeared in six search proxy samples. The live homepage was fetchable and had a homepage canonical.

Inspect the exact homepage URL and submit the existing sitemap in Search Console.

Verify: Record Google's indexing status and selected canonical.

[crawl-summary.json](../raw/crawl-summary.json) · [search-grounding.json](../raw/search-grounding.json)

## Student profiles inherit homepage metadata

The source gives valid profiles a title and description while inheriting the homepage canonical and social URL. No real profile URL was crawled.

Choose a consent-aware indexing policy and put route-specific metadata on the routes that own it.

Verify: Use a consented test profile and inspect its anonymous response.

[layout.tsx](../../web/src/app/layout.tsx) · [page.tsx](../../web/src/app/u/[handle]/page.tsx)
