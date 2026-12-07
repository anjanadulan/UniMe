# Content Quality

Score: 60/100.

- FAQ states broad survey eligibility and explains ethical tutoring

## Pilot status is ambiguous

The homepage says registration is closed while login exposes Google sign-in. The lead emphasizes boarding and rentals that are planned for later.

Distinguish the survey, account sign-in and marketplace availability; rewrite the H1 and lead around campus tech.

Verify: Confirm the facts with the owner, then compare the hero, FAQ, login, README and llms.txt.

[homepage.json](../raw/homepage.json) · [page-2.html](../raw/page-2.html) · [05-copy-and-offsite.md](../fixes/05-copy-and-offsite.md)

## Public ownership and privacy explanation is thin

The footer lacks an evident public About/contact/privacy explanation. Optional ID handling is described in signed-in settings.

Publish verified owner contact, survey and optional ID data practices, and a reporting path.

Verify: Check that the public footer links to the disclosure and the contact works.

[FooterDirectory.tsx](../../web/src/components/FooterDirectory.tsx) · [ProfileSettingsClient.tsx](../../web/src/app/settings/profile/ProfileSettingsClient.tsx)
