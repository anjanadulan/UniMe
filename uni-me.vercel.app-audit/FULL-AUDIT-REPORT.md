# UniMe site-wide SEO audit

**December 3, 2026 · SEO health score: 77/100**

UniMe’s homepage is reachable over HTTPS, serves crawlable HTML, and has a valid homepage-only sitemap. The most urgent fix is to make the page usable when JavaScript fails: Chrome remained on the intro splash with the content invisible and scrolling locked. The next priorities are to describe the Sri Lankan campus tech pilot clearly and confirm Google’s indexing state in Search Console. The site is a pre-launch student platform with a survey and account sign-in.

## Coverage

| Check | Result |
|---|---|
| Live discovery crawl | Two linked or sitemap-listed HTML URLs, both 200. The homepage is the only eligible page in that set. Login is intentionally noindex. The bounded crawl completed with zero fetch errors and no robots blocks. |
| Sitemap and directives | One HTTPS location. robots.txt and llms.txt returned 200. An HTTP request redirected to HTTPS with 308. |
| Browser and lab | Chrome at 390 × 844 and 1440 × 900. Lighthouse 13.7.0, one mobile run, one desktop run and one Agentic Browsing run. A separate mobile run blocked UniMe’s external JS while leaving inline JS enabled. |
| Repository | Next.js metadata, static directives, intro and navigation source. Real student profiles and signed-in workflows were outside scope. |
| Not measured | Google index coverage, field CWV and INP, organic traffic, conversion counts, search volume, rankings, backlinks and live assistant answers. |

[Crawl evidence](raw/crawl-summary.json) · [Chrome evidence](raw/browser-checks.json) · [Mobile Lighthouse](raw/lighthouse-mobile.json) · [Desktop Lighthouse](raw/lighthouse-desktop.json)

## Weighted score

| Category | Score | Weight | Weighted points | Basis |
|---|---:|---:|---:|---|
| Technical SEO | 85 | 22% | 18.70 | Crawlable homepage and clean sitemap; inherited canonicals and profile indexing policy need review. |
| Content quality | 60 | 23% | 13.80 | The FAQ explains the pilot, but the hero and public documentation obscure what is available and who operates it. |
| On-page SEO | 74 | 20% | 14.80 | Descriptive metadata and a clear survey CTA; the H1 misses the audience and focus. |
| Structured data | 90 | 10% | 9.00 | Five parsable graph types on the homepage. Keep facts aligned and move site-specific URLs out of hard-coded copies. |
| Performance | 80 | 10% | 8.00 | Strong lab scores; the intro failure and slower mobile visual completion affect usability. |
| AI search readiness | 77 | 10% | 7.70 | Server-rendered text, working llms.txt and open crawler policy. Launch facts and brand identity need greater consistency. |
| Images | 95 | 5% | 4.75 | Working 1200 × 630 social card, descriptive metadata and decorative hero SVG. |
| **Total** | | **100%** | **76.75** | Rounded to 77. This is an audit rubric, separate from Lighthouse’s SEO score and Google’s search reports. |

## Findings

1. **High · The intro can trap visitors on the splash screen.** On mobile Chrome with UniMe’s external JS blocked, the main element still had opacity 0, overflow was hidden, and the intro was still active after 4.2 seconds following load. The regular 390 px view exposed the survey and fit the viewport without horizontal overflow. The root script enables the intro before React loads; the 3.6-second fallback also depends on React. Keep first paint visible and let decoration fail independently. [Blocked-bundle screenshot](screenshots/mobile-bundles-blocked.png) · [Normal mobile screenshot](screenshots/mobile.png) · [Intro component](../web/src/components/IntroReveal.tsx)

2. **High · The opening promise and launch status are ambiguous.** The H1 says “A platform for university life.” The opening copy emphasizes boarding and rentals, which the page itself places later. The title and description already state a Sri Lankan campus IT and tech marketplace scope. The home page says registration is closed while the public login exposes an enabled Google sign-in. The README also describes a static export with no accounts, even though the repository now contains auth routes and profiles. Distinguish account sign-in, survey participation, and pilot eligibility after confirming account availability. Both observed survey short links land at the same Google Form. [Homepage](https://uni-me.vercel.app/) · [Login](https://uni-me.vercel.app/login) · [Copy drafts](fixes/05-copy-and-offsite.md)

3. **High · Google visibility is unverified.** The homepage passes the observed fetch and canonical checks, but the sampled search results did not return the production hostname. Search Console URL Inspection is the way to establish whether Google has indexed the page and selected the intended canonical. A one-URL sitemap is reasonable while inventory is planned. Update its December 2 lastmod after meaningful public changes; Google ignores the priority and changefreq hints. [Live sitemap](https://uni-me.vercel.app/sitemap.xml) · [Google URL Inspection](https://support.google.com/webmasters/answer/9012289) · [Google sitemap guidance](https://developers.google.com/search/docs/crawling-indexing/sitemaps/build-sitemap)

4. **Medium · Public student profiles inherit homepage signals in source.** The root layout sets the homepage canonical and OG URL. The profile route sets its own title and description for valid users without overriding those fields. No real profile was fetched. Treat this as a source finding and a privacy decision: choose explicit noindex by default unless students are intentionally offered search discoverability. Give explicitly indexable profiles their own URLs, and normalize equivalent handle aliases. Login already returns noindex. Auth still controls private routes. [Root metadata](../web/src/app/layout.tsx) · [Public profile route](../web/src/app/u/[handle]/page.tsx) · [Google noindex guidance](https://developers.google.com/search/docs/crawling-indexing/block-indexing)

5. **Medium · Keyboard focus and the mobile menu label need fixes.** Enter on Skip to content changed the hash to `#top` in Chrome while focus remained on a link. The smooth-scroll handler prevents default navigation and does not focus main. Lighthouse also found that the visible “Menu” text is missing from the accessible name. The six row vote links measured 62 × 28 px at 390 px, above 24 px in both dimensions; consider enlarging them for touch comfort. [Navigation source](../web/src/components/Navbar.tsx) · [Scroll behavior](../web/src/components/GsapMotion.tsx)

6. **Medium · Resolve a script 404 before relying on conversion measurement.** Lighthouse recorded HTTP 404 and strict MIME rejection for `/ef39ade979018153/script.js` on both runs. The source includes Vercel Analytics. The failing script's ownership and the effect on event collection were not established. Trace the loader and validate the intended survey event separately. [Console evidence](raw/lighthouse-mobile.json)

7. **Medium · Publish a small public trust and privacy page.** The FAQ already explains ethical tutoring and proposed moderation. The public footer offers navigation, the survey and WhatsApp, while optional ID handling is described in signed-in settings. Give students a public explanation of who operates UniMe, where to report problems and how survey or optional verification data is handled. Publish only confirmed details. [Footer](../web/src/components/FooterDirectory.tsx) · [Profile settings](../web/src/app/settings/profile/ProfileSettingsClient.tsx)

8. **Low · Keep the good technical basics.** The homepage has one H1, crawler-visible HTML, matching title and social metadata, five parsable JSON-LD types, a 200 SVG icon and a 274,266-byte PNG social image. The decorative SVG hero has no alt obligation when hidden from assistive technology. Structured data parsing does not establish rich-result eligibility. Use one canonical host for sitemap, robots and JSON-LD, particularly if the domain changes. [Robots](https://uni-me.vercel.app/robots.txt) · [Social card](https://uni-me.vercel.app/share.png)

## Performance and visual checks

| Device | Lighthouse performance | LCP | Speed Index | TBT | CLS |
|---|---:|---:|---:|---:|---:|
| Mobile | 95 | 1.39 s | 4.42 s | 172 ms | 0 |
| Desktop | 99 | 0.41 s | 1.26 s | 0 ms | 0 |

The normal lab runs scored 100 for Lighthouse SEO. The resulting lab LCP does not establish when a student can see and use the hero, especially in the blocked-bundle condition. Lighthouse’s estimated mobile render-blocking savings were about 300 ms. Fix the reveal before optimizing CSS. TBT is a lab measurement and does not substitute for field INP. The screenshots are Chrome viewport emulations. [Desktop screenshot](screenshots/desktop.png) · [Google Core Web Vitals](https://web.dev/articles/vitals)

## Keyword opportunities

These are ideas supported by the crawl, public search samples, and observed category pages. No volume, numerical difficulty or ranking was measured. Proposed routes are editorial targets.

| Query | Intent | Recommended first destination |
|---|---|---|
| UniMe Sri Lanka | Brand navigation | Homepage |
| UniMe student tech support | Brand navigation | Homepage |
| UniMe student survey | Brand navigation | Homepage primary CTA |
| coding help for university students Sri Lanka | Commercial | Coding guide with pilot status |
| programming tutor Sri Lanka for university students | Commercial | Same coding guide |
| code debugging help for students | Informational | Same coding guide |
| Python programming help for university students Sri Lanka | Informational | Example in the coding guide |
| Java programming help for university students Sri Lanka | Informational | Example in the coding guide |
| software engineering final year project mentoring Sri Lanka | Commercial | Mentoring guide when available |
| web development project feedback for university students | Informational | Project feedback section |
| app development mentoring Sri Lanka for students | Commercial | Project feedback section |
| Arduino project troubleshooting Sri Lanka | Informational | IoT checklist when reviewed |
| ESP32 project help for university students Sri Lanka | Informational | IoT checklist when reviewed |
| IoT project mentoring for Sri Lankan university students | Commercial | IoT page when the pilot supports it |
| laptop setup for programming students | Informational | Student setup guide |
| VS Code and Git setup for Sri Lankan university students | Informational | Same setup guide |
| student tech marketplace Sri Lanka | Transactional | Marketplace once inventory is live |
| buy and sell used laptops on campus Sri Lanka | Transactional | Marketplace once inventory is live |
| used laptop checklist for software engineering students | Informational | Campus laptop checklist |
| second hand computer accessories for university students Sri Lanka | Transactional | Marketplace once inventory is live |

### Student questions

Google’s live People Also Ask box was unavailable. The first two questions are derived from the used-laptop market’s buyer guides and discussion; the others are editorial questions inferred from the site and category searches.

| Question | Current answer | Recommended format |
|---|---|---|
| What should I check before buying a used laptop? | No checklist | Battery, ports, condition and handover checklist |
| How can I check warranty and after-sales support? | No buying guidance | Questions to ask the seller and written warranty examples |
| Can someone review my code without doing the assignment? | Ethical support is covered in the FAQ | A direct answer with examples of allowed and excluded help |
| Which students can join the UniMe pilot? | Survey eligibility is broad; pilot access is less clear | A short eligibility block once confirmed |
| When will the marketplace open? | No date is announced | Status block kept consistent across surfaces |
| What should I install before my first programming lab? | Computer setup is listed as proposed | A reviewed walkthrough with source links |

[ikman used laptops](https://ikman.lk/en/ads/sri-lanka/laptop-netbook?enum.condition=used) · [Peradeniya computer engineering lab resources](https://faq.ce.pdn.ac.lk/labs_n_resources/) · [Sri Lankan used-laptop discussion](https://www.reddit.com/r/srilanka/comments/1uo2f3c/used_laptop_buying_advice/)

## Competitor and content gaps

| Observed site | What its page answers | UniMe opportunity |
|---|---|---|
| [UniHub](https://unihub.lk/) | Gives students clear routes into tutoring, course help and marketplace browsing. [Marketplace](https://www.unihub.lk/marketplace) | Explain how local peer tech help and campus handovers will work. Publish browse pages when there is inventory. |
| [Websiter](https://websiter.lk/software-engineering-assignment-help-sri-lanka) | Describes code review, debugging and mentoring in more detail than UniMe’s current service rows. | Publish original examples and make the distinction between feedback and completing coursework clear. |
| [ikman](https://ikman.lk/en/ads/sri-lanka/laptop-netbook?enum.condition=used) | Provides real inventory, filters, and used-laptop buying guidance. | Publish a campus device checklist before opening the marketplace. |

The most useful missing pages are a trust and privacy explanation, a coding help guide, and a used-laptop checklist. Six links to homepage fragments are useful navigation. Give a topic its own URL when the content can answer a distinct student task on its own.

## AI and agent readiness

Lighthouse Agentic Browsing passed **3 of 3 applicable checks**. The accessibility tree, layout stability and llms.txt passed. Three WebMCP checks and one resource discovery manifest check were not applicable. Chrome exposes named links and headings in its accessibility tree, and the survey is a standard link. Client JS still gates the visual experience when bundles fail. The published robots file permits crawling and advertises search, AI input and AI training. Verify that training reflects the owner’s intent. llms.txt works but repeats the ambiguous registration wording. The tested AI catalog discovery URL returned 404. Markdown delivery and WebMCP are optional here. [Lighthouse Agentic Browsing](raw/lighthouse-agentic.json) · [Live llms.txt](https://uni-me.vercel.app/llms.txt) · [AI catalog evidence](raw/crawl-summary.json)

### Search and entity grounding

**WebSearch proxy.** These sampled search outputs did not return the UniMe production hostname. They neither establish Google indexing nor measure inclusion in AI assistant answers.

| Exact query | Sample observation |
|---|---|
| `site:uni-me.vercel.app UniMe` | No results in the sample. |
| `"UniMe" "Sri Lanka" university students` | A similarly named Sri Lankan education company and University of Messina results appeared. |
| `"uni-me.vercel.app" student survey` | An unrelated third-party channel directory was returned. |
| `student tech marketplace Sri Lanka university students` | UniHub and Campus Zone appeared. |
| `coding help for university students Sri Lanka` | SriAI and several university resources appeared. |
| `buy used laptop campus students Sri Lanka` | UniHub’s marketplace and established laptop sellers appeared. |

[Acumen Holdings’ UniMe entity](https://acumen-holdings.com/company-structure/) · [University of Messina](https://www.unime.it/) · [Campus Zone store](https://campuszone.lk/store) · [SriAI Learning Hub](https://sriai.app/learning)

Use “UniMe” consistently with a Sri Lanka and campus tech qualifier. The public llms.txt links to the project repository. Update the repository’s launch status and only connect verified owned profiles in structured data. No backlink count or toxicity signal was measured. Prioritize mentions from campus groups with a real reason to share the survey or guide.

## Ready-to-use fixes

- **Visible first paint:** Remove the root script’s pre-hydration intro flag and the styles that hide main. Keep your theme setting and decorative motion. [Next.js implementation notes](fixes/06-nextjs-implementation.md)
- **Specific heading:** “Campus tech for Sri Lankan university students.” Explain the survey and the pre-launch scope directly underneath. [Copy and metadata](fixes/05-copy-and-offsite.md)
- **Profile policy:** Give valid student profile pages their own explicit robot directives after the privacy decision. Set homepage canonical and OG URL at the homepage. [Metadata snippet](fixes/06-nextjs-implementation.md)
- **Consistent crawler summary:** Update llms.txt when the visible launch facts change. [Draft](fixes/03-llms.txt)

[Prioritized action plan](ACTION-PLAN.md) · [Fix kit](fixes/README.md) · [Structured audit data](audit-data.json)
