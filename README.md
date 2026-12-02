# UniMe

A student platform for university communities in Sri Lanka, starting with IT support and a student tech marketplace.

UniMe is in early development. A student survey is helping identify common problems and choose which services to launch first.

[Take the student survey](https://forms.gle/3QY4jTiZkqCAArmc9) · [Web development guide](web/README.md) · [Download the A4 survey poster](output/pdf/uni-me-survey-wall-poster-A4.pdf)

## Current status

This repository contains a responsive Next.js development site and survey campaign materials. The site introduces the platform, describes proposed services, and explains development status.

Registration is not open, and no launch date has been announced. The current site is a static export (`output: "export"`); accounts, live marketplace listings, and service transactions are not implemented. There is no signup form, backend, or analytics tracking.

## Proposed services

- **Coding support:** debugging help and explanations so students understand their code.
- **Website and app development:** help building, improving, or fixing websites and apps.
- **IoT and electronics support:** circuit troubleshooting, hardware assembly, and project guidance.
- **Computer setup:** software installation and configuration.
- **IT assignment tutoring:** explanations, guidance, and feedback that help students learn and complete their own work.
- **Tech marketplace:** buying and selling computers, accessories, components, and project kits.

These are proposed offers, not currently available services. Survey responses will guide launch priorities. Students from any field of study can contribute their needs and ideas.

The wider platform vision includes boarding, rentals, and other student services. The planned campus pilot focuses on listing tools, private inquiries, and moderation.

## Site highlights

- **Responsive UI & theme support:** light and dark mode toggle persisted in `localStorage`, defaulting to system preference.
- **Motion & interaction:** GSAP (`ScrollTrigger`, `ScrollToPlugin`) animations, Lenis smooth scrolling on desktop fine pointers, interactive 3D hero visual, and scroll-spy navigation.
- **Accessibility & resilience:** respects `prefers-reduced-motion`, includes skip-to-content and keyboard navigation, and stays readable with JavaScript disabled.
- **Static export:** builds cleanly to static HTML, CSS, and JS in `web/out/`.

## Tech stack

- **Framework:** Next.js 16 (App Router, static export)
- **UI & language:** React 19, TypeScript 5
- **Styling & typography:** Custom CSS design system and Geist fonts (`GeistSans`, `GeistMono`)
- **Motion:** GSAP 3 and Lenis

## Run locally

Requires **Node.js 20.9+** and **npm**.

```sh
git clone https://github.com/anjanadulan/UniMe.git
cd UniMe/web
npm ci
npm run dev
```

Open the local URL printed by Next.js, normally [http://localhost:3000](http://localhost:3000).

On Windows PowerShell, use `npm.cmd` in place of `npm` if execution policy blocks the `npm.ps1` wrapper.

## Configuration

For a production build, copy `web/.env.example` to `web/.env.local` and set `NEXT_PUBLIC_SITE_URL` to the deployed site's HTTPS address:

```env
NEXT_PUBLIC_SITE_URL=https://your-domain.example
```

This value sets `metadataBase` for Open Graph and page metadata. Local development defaults to `http://localhost:3000`.

Keep local environment files out of version control; they are excluded by [.gitignore](.gitignore).

## Check, build, and deploy

Run these commands from `web/`:

```sh
npm run typecheck
npm run build
```

The build outputs a static site to `web/out/`. Deploy the contents of `web/out/` to any static hosting provider (such as GitHub Pages, Cloudflare Pages, Netlify, or Vercel).

The project has no `start` script because it uses static export; use `npm run dev` for local development. Adding server-side features later will require removing `output: "export"` from `web/next.config.ts`.

## Repository layout

```text
web/
  src/app/
    page.tsx              Landing page content and proposed services
    layout.tsx            Metadata, Geist fonts, theme init, and stylesheets
    icon.svg              Favicon
  src/components/
    Navbar.tsx            Responsive header, mobile menu, and theme toggle
    HeroVisual.tsx        Interactive 3D hero visual and blueprint graphic
    GsapMotion.tsx        GSAP scroll triggers, Lenis smooth scroll, and motion
    FooterDirectory.tsx   Collapsible footer navigation groups
    Brand.tsx             Shared UniMe mark and wordmark
  public/                 Stylesheets, vendored design assets, and static files
  next.config.ts          Next.js static export configuration
  .env.example            Public site URL configuration example
  README.md               Web development notes
output/
  imagegen/               Survey artwork, captions, and design prompts
  pdf/                    Print-ready A4 survey poster and PNG export
```

## Student feedback

The survey asks about students' current needs, existing alternatives, preferred IT services, trust concerns, and interest in selling items or offering services.

[Share your ideas through the survey](https://forms.gle/3QY4jTiZkqCAArmc9).

## Third-party licenses

Vendored design assets retain their [license](web/public/assets/LICENSE). Bundled font license files are included in [web/public/fonts/](web/public/fonts/). Review those terms when reusing the bundled assets.
