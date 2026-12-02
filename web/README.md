# UniMe development page

A responsive Next.js App Router development page for UniMe, with the university-life hero, light/dark theme toggle, instant 0ms CSS hero entrance, GSAP and Lenis scroll motion, survey conversion dock, 1-tap campus share, and development footer. The second section lists six proposed IT offers: coding support, website and app development, IoT and electronics support, computer setup, IT assignment tutoring, and a tech marketplace. Survey responses guide launch priorities. There is no signup form or backend.

## Run locally

Use Node.js 20.9 or later (supported by Next.js 16). From the repository root:

```powershell
cd web
npm.cmd ci
npm.cmd run dev
```

Open the local URL printed by Next.js (usually `http://localhost:3000`).

## Check and build

```powershell
npm.cmd run typecheck
npm.cmd run build
```

The build creates `out/`, ready to deploy to a static hosting provider. `next start` is not used for a static export. Use `npm.cmd run dev` for local development.

`npm.cmd` avoids Windows PowerShell restrictions on the `npm.ps1` wrapper. Adding server-side marketplace features later will require removing `output: "export"` from `next.config.ts` and choosing a server runtime.

## Edit

- `src/app/page.tsx`: page content, proposed services, and survey CTAs.
- `src/app/layout.tsx`: metadata, OpenGraph preview, Geist fonts, bundled CSS imports, theme init, and Vercel Web Analytics.
- `src/app/icon.svg`: favicon.
- `src/components/Navbar.tsx`: responsive navigation, mobile menu, theme toggle, and vote CTA.
- `src/components/HeroVisual.tsx`: interactive 3D hero visual and blueprint graphic.
- `src/components/GsapMotion.tsx`: GSAP (`ScrollTrigger`, `ScrollToPlugin`) animations and Lenis smooth scrolling.
- `src/components/SurveyDock.tsx`: dismissible floating scroll survey prompt.
- `src/components/ShareButton.tsx`: Web Share API / WhatsApp share button.
- `src/components/FooterDirectory.tsx`: collapsible footer link groups.
- `src/components/Brand.tsx`: shared UniMe mark and name.
- `src/styles/unime.css`: palette, dark/light tokens, hero CSS animations, and page-specific styles.
- `public/share.png`: 1200×630 OpenGraph and Twitter social preview card.

Typography uses `geist` (`GeistSans` and `GeistMono`), configured in `src/app/layout.tsx`. Selected design-taste-frontend stylesheets are bundled from `src/styles/`, alongside their license (`src/styles/ASSETS_LICENSE`). Reduced-motion and no-script visitors can still read all content.

Set `NEXT_PUBLIC_SITE_URL` to the production HTTPS site URL (defaults to `https://uni-me.vercel.app`) so canonical links and social previews resolve to the live domain.
