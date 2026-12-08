# UniMe

UniMe is an early-access platform for Sri Lankan university students. Compare prices from local tech stores and sign in for UniMe AI study help and verified campus chat. Campus Buy & Sell is planned.

[Live site](https://uni-me.aw1.workers.dev/) · [Tech Marketplace](https://uni-me.aw1.workers.dev/marketplace) · [Take the student survey](https://forms.gle/uFRiuPY5a9wJiV566) · [Web development guide](web/README.md) · [Download the A4 survey poster](output/pdf/uni-me-survey-wall-poster-A4.pdf)

## Current status

UniMe is in **early access** on Cloudflare Workers (`https://uni-me.aw1.workers.dev/`):

- **Tech price comparison (Public):** Compare Sri Lankan LKR prices across local electronics and computer stores for IoT components, laptop accessories, and lab gear.
- **UniMe AI study help (Signed-in students):** Coursework explanations, debugging walkthroughs, and academic support.
- **Verified campus chat (Signed-in students):** Campus discussion rooms gated by university Google email auto-verification or Student ID review.
- **Campus Buy & Sell (Planned · v1.1):** Student-to-student used hardware listings for verified members.

## Planned campus services (roadmap)

- **Coding support:** debugging help and explanations so students understand their code.
- **Website and app development:** help building, improving, or fixing websites and apps.
- **IoT and electronics support:** circuit troubleshooting, hardware assembly, and project guidance.
- **Computer setup:** software installation and configuration.
- **IT assignment tutoring:** explanations, guidance, and feedback that help students learn and complete their own work.
- **Campus Buy & Sell (v1.1):** verified student-to-student listings for used laptops, components, and project kits.

Survey responses continue to guide launch priorities for peer IT services, Campus Buy & Sell, and later-stage boarding and rentals.

## Site highlights

- **Responsive UI & theme support:** light and dark mode toggle persisted in `localStorage`, defaulting to system preference.
- **Instant hero entrance & scroll motion:** 0ms CSS `@keyframes` hero entrance (zero hydration flash), GSAP (`ScrollTrigger`, `ScrollToPlugin`) scroll reveals, Lenis smooth scrolling on desktop fine pointers, interactive 3D hero visual, and scroll-spy navigation.
- **Survey conversion flow:** primary voting CTAs across hero, navbar, service rows, footer, dismissible scroll dock (`SurveyDock`), and 1-tap campus sharing (`ShareButton` via Web Share API / WhatsApp).
- **SEO & social sharing:** 1200×630 OpenGraph / Twitter preview card (`share.png`), `robots.txt`, `sitemap.xml`, and cookie-free Vercel Web Analytics.
- **Accessibility & resilience:** respects `prefers-reduced-motion`, includes skip-to-content and keyboard navigation, and stays readable with JavaScript disabled.

## Tech stack

- **Framework:** Next.js 16 (App Router, static export, bundled CSS)
- **UI & language:** React 19, TypeScript 5
- **Styling & typography:** Custom CSS design system and Geist fonts (`GeistSans`, `GeistMono`)
- **Motion & analytics:** GSAP 3, Lenis, and `@vercel/analytics`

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
    layout.tsx            Metadata, OpenGraph, Geist fonts, bundled CSS, and Analytics
    icon.svg              Favicon
  src/components/
    Navbar.tsx            Responsive header, mobile menu, theme toggle, and vote CTA
    HeroVisual.tsx        Interactive 3D hero visual and blueprint graphic
    GsapMotion.tsx        GSAP scroll triggers, Lenis smooth scroll, and motion
    FooterDirectory.tsx   Collapsible footer navigation groups
    SurveyDock.tsx        Dismissible scroll survey dock
    ShareButton.tsx       Native Web Share / WhatsApp share button
    Brand.tsx             Shared UniMe mark and wordmark
  src/styles/             Bundled CSS stylesheets and third-party asset license
  public/                 OpenGraph preview (share.png), robots.txt, and sitemap.xml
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

Vendored design stylesheets retain their [license](web/src/styles/ASSETS_LICENSE). Review those terms when reusing the bundled stylesheets.
