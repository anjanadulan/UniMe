# On-Page SEO

Score: 74/100.

- Topic and geographic qualifiers are already present in title and description

- Survey CTA works without an account in the source markup

## Headline does not communicate the pilot focus

The generic H1 neither names Sri Lanka nor identifies campus tech. Individual service links currently point to anchors.

Use the audience and pilot focus in the headline. Publish independent URLs only for useful guides or live categories.

Verify: Validate one intent-specific H1 and crawl the guide links after publishing.

[homepage.json](../raw/homepage.json) · [04-titles-and-descriptions.csv](../fixes/04-titles-and-descriptions.csv)

## The skip link and Menu name need repair

Pressing Enter on skip changed the hash while focus stayed on a link. Lighthouse reports a mismatch between visible Menu text and its accessible name.

Preserve native skip-link focus and include Menu in the accessible name.

Verify: Test keyboard focus into main and rerun the label content name audit.

[browser-checks.json](../raw/browser-checks.json) · [lighthouse-mobile.json](../raw/lighthouse-mobile.json)
