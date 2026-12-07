# UniMe SEO action plan

**Audit date:** December 3, 2026. **Recheck:** January 2, 2027. Scope is the [public pre-launch site](https://uni-me.vercel.app/).

## Quick wins · days 1–7

| Priority | Task | Surface / effort | Dependency | Verify or falsify | Leading indicator |
|---|---|---|---|---|---|
| High | Render the headline and survey link at first paint. Keep the intro decorative and release page scrolling immediately. | Codebase · medium | None | Block only UniMe’s external JS bundles in a fresh mobile browser. Main opacity stays 1, scrolling works, and the survey link is usable. | Time to a visible hero and repeatable mobile Speed Index |
| High | Distinguish account sign-in, the open survey, and the future marketplace pilot. Put Sri Lanka, the campus audience and the tech focus in the H1. | Codebase · low | Confirm exactly who may create accounts | Compare the hero, metadata, FAQ, login, README and llms.txt. Ask three students to name one action available now and one planned feature. | Correct first-task answers and survey clicks where measured |
| High | Inspect the homepage and submit the existing sitemap in Search Console. | Off-site account · low | Site owner access | URL Inspection shows whether Google can fetch and index the homepage and which canonical it selected. The sitemap is processed. | Valid indexing state and branded impressions |
| Medium | Choose a search policy for public student profiles. | Codebase · low | Privacy and product decision | A consented test profile returns a deliberate noindex tag or its own canonical and social URL. Signed-out admin stays gated. | No unintended student profiles indexed |
| Medium | Fix skip-link focus and include “Menu” in the mobile button’s accessible name. | Codebase · low | None | Press Tab, Enter, then Tab. Focus moves to main and the next target is inside content. Voice input can name the visible Menu button. | Repeatable keyboard and accessible-name checks |
| Medium | Resolve the homepage script that returns 404. | Codebase or hosting · low | Identify the integration that injects it | The request returns executable JavaScript or disappears; Lighthouse stops reporting the associated errors. Validate any intended survey click tracking. | Zero repeat console errors from that script |

## Strategic work · weeks 2–8

| Priority | Task | Surface / effort | Dependency | Verify or falsify | Leading indicator |
|---|---|---|---|---|---|
| Medium | Publish a public About, contact and privacy page covering the team, support and survey or optional ID data. | Codebase · medium | Owner confirms contact, retention and reporting details | Footer links to live information consistent with actual handling; support contact works. | Fewer repeated eligibility or data questions |
| Medium | Publish an original coding and debugging guide and a campus used-laptop checklist. Link from the corresponding homepage sections. | Codebase · medium | Student-reviewed examples and clear academic boundaries | Pages answer distinct tasks, have their own metadata, and are reached through ordinary links. | Relevant impressions and clicks for each guide |
| Medium | Use a consistent UniMe brand qualifier across the site, project README, and owned profiles. | Codebase / off-site · low | Confirm ownership and public URLs | Each surface links to the canonical site and describes the same launch status. | More official results for the exact brand queries below |
| Medium | Index marketplace categories when students can browse actual inventory and see clear safety rules. | Codebase · high | Pilot launch and moderation readiness | Verify inventory, canonical category URLs, clear reporting routes and useful copy without placeholder counts or prices. | Eligible category URLs and organic visits to live inventory |
| Low | Centralize the canonical host and review advertised crawler policy. Keep sitemap lastmod in sync with meaningful public changes. | Codebase / hosting · low | Domain and AI training policy decisions | HTML metadata, sitemap, robots, llms.txt and JSON-LD consistently use the chosen host. | No cross-host drift after deployment |

## January 2, 2027 recheck

1. Repeat the anonymous link and sitemap crawl. Keep the homepage eligible and login noindex. Only add public guides when ready.
2. Repeat Lighthouse three times per device and use medians. Compare mobile Speed Index with 4.42 s, LCP with 1.39 s, and CLS with 0. Check field INP where data exists.
3. Repeat the failed-bundle and keyboard tests. The headline and survey link should remain visible and the skip link should move focus to main.
4. Recheck Search Console URL Inspection, sitemap processing, and any intended analytics events. Validate changed structured data in Rich Results Test.
5. Repeat the six literal queries in [the audit report](FULL-AUDIT-REPORT.md#search-and-entity-grounding). Record official-source sightings without inferring rankings or impressions.
