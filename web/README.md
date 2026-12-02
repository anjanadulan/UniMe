# UniMe development page

A responsive Next.js App Router development page for UniMe, with the university-life hero, light/dark theme toggle, GSAP and Lenis motion, and development footer. The second section lists six proposed IT offers: coding support, website and app development, IoT and electronics support, computer setup, IT assignment tutoring, and a tech marketplace. Survey responses will guide launch priorities. There is no signup form, backend, or tracking.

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

- `src/app/page.tsx`: page content and sections.
- `src/app/layout.tsx`: page metadata, Geist font setup, theme initialization, and stylesheets.
- `src/app/icon.svg`: favicon.
- `src/components/Navbar.tsx`: responsive navigation to the planned offers, mobile menu, and light/dark theme toggle.
- `src/components/HeroVisual.tsx`: interactive 3D hero visual and blueprint graphic.
- `src/components/GsapMotion.tsx`: GSAP (`ScrollTrigger`, `ScrollToPlugin`) animations and Lenis smooth scrolling.
- `src/components/FooterDirectory.tsx`: collapsible footer link groups.
- `src/components/Brand.tsx`: shared UniMe mark and name.
- `public/unime.css`: palette, dark/light tokens, and page-specific styles.

Typography uses `geist` (`GeistSans` and `GeistMono`), configured in `src/app/layout.tsx`. Selected design-taste-frontend stylesheets are vendored in `public/assets/`, alongside their license. Reduced-motion and no-script visitors can still read all content.

Design decisions and earlier skill-check state are recorded in `.taste-skill/`. No photographs, testimonials, product listings, or customer figures have been invented. Set `NEXT_PUBLIC_SITE_URL` to the real HTTPS site URL before a production build so social previews use the correct domain. The default is `http://localhost:3000` for development; no production canonical URL is claimed.
