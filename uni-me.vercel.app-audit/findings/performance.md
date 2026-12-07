# Performance (CWV)

Score: 80/100.

- Lighthouse performance 95 mobile and 99 desktop in single lab runs

- CLS 0 in both runs

## JS bundle failure can hide the page

After the mobile blocked-bundles run, main opacity remained 0 and scroll was hidden 4.2 seconds after load.

Make the hero and survey available before hydration and keep the splash nonblocking.

Verify: Block site bundles; verify visible content, scrolling and working survey link.

[browser-checks.json](../raw/browser-checks.json) · [mobile-bundles-blocked.png](../screenshots/mobile-bundles-blocked.png)

## A homepage script returns 404

Both Lighthouse runs recorded 404 and MIME rejection for /ef39ade979018153/script.js. Ownership and effect on event collection are unconfirmed.

Identify the loader, repair or remove the request, and verify any intended survey tracking separately.

Verify: Check for clean browser console and correct event collection.

[lighthouse-mobile.json](../raw/lighthouse-mobile.json) · [lighthouse-desktop.json](../raw/lighthouse-desktop.json)
