# Next.js implementation notes

## Make the intro optional

In `web/src/app/layout.tsx`, remove the boot script’s decision to set `data-intro="active"` before React can recover. Keep theme initialization. In `web/src/styles/unime.css`, remove intro-state rules that hide main, disable its controls, pause the hero or lock scrolling. Keep any retained animation out of the pointer and focus path and clear of the headline and survey link. Verify against [the failed-bundle run](../raw/browser-checks.json).

## Put the homepage canonical on the homepage

Preserve `metadataBase` globally and put the homepage canonical and social URL on the homepage:

```tsx
alternates: { canonical: "/" },
openGraph: { /* keep the existing home fields */ url: "/" },
```

If public student profiles should stay out of search, give valid profiles explicit metadata after confirming that policy:

```tsx
robots: { index: false, follow: true },
```

For profiles deliberately made indexable with consent, set each profile’s canonical and Open Graph URL to its own preferred URL. Keep authentication on private pages. Allow crawlers to read public pages that rely on noindex.

## Preserve keyboard names and focus

Give the menu button an accessible name that includes its visible “Menu” text and retain `aria-expanded`. Make the skip target focusable:

```tsx
<main id="top" tabIndex={-1}>
```

Exempt the skip link from the smooth-scroll handler. Verify with Tab, Enter, then Tab. The next focus target should be inside main.
