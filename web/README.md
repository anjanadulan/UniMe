# UniMe development page

A responsive Next.js App Router development page for UniMe, with the original university-life hero and development footer. The second section lists six proposed IT offers: coding support, website and app development, IoT and electronics support, computer setup, IT assignment tutoring, and a tech marketplace. Survey responses will guide launch priorities. There is no signup form, backend or tracking.

## Run locally

Use a Node.js version supported by the installed Next.js release.

```powershell
cd D:\My-Projects\Uni-me\web
npm.cmd ci
npm.cmd run dev
```

Open the local URL printed by Next.js.

## Check and build

```powershell
npm.cmd run typecheck
npm.cmd run build
```

The build creates `out/`, ready to deploy to a static hosting provider. `next start` is not used for a static export. Use `npm.cmd run dev` for local development.

`npm.cmd` avoids Windows PowerShell restrictions on the `npm.ps1` wrapper. Adding server-side marketplace features later will require removing `output: "export"` from `next.config.ts` and choosing a server runtime.

## Edit

- `src/app/page.tsx`: page content and sections.
- `src/components/Navbar.tsx`: responsive navigation to the planned offers, with a mobile menu.
- `src/components/Brand.tsx`: shared UniMe mark and name.
- `public/unime.css`: palette and page-specific styles.
- `src/app/layout.tsx`: page metadata.
- `src/app/icon.svg`: favicon.

The page serves two IBM Plex WOFF2 font files locally, with their OFL licenses in `public/fonts/`. Selected design-taste-frontend assets are vendored unchanged in `public/assets/`, alongside their license. These assets handle the hero entrance, hover feedback and the launch-plan text treatment. Reduced-motion and no-script visitors can still read all content.

The design decisions and skill-check state are recorded in `.taste-skill/`. No photographs, testimonials, product listings or customer figures have been invented. Set `NEXT_PUBLIC_SITE_URL` to the real HTTPS site URL before a production build so social previews use the correct domain. The default is localhost for development; no production canonical URL is claimed.
