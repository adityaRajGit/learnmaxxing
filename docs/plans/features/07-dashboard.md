# Story #7 — Plan

[Spec](../../specs/features/07-dashboard.md). Builds on #3 (header), #4 (API) and #5 (icons, New set page).

- [x] **Data.** `lib/content/dashboard.ts`: load topics, general sets and own sets with their counts at the same time, then group them. The database counts, so questions are never loaded.
- [x] **Cards.** `app/dashboard/TopicCard.tsx`.
- [x] **Start game.** `app/dashboard/StartGameButton.tsx`, the only part that runs in the browser.
- [x] **Page.** New set link, empty state, cards.
- [x] **Playwright.** `e2e/dashboard.spec.ts`: counts for private and general sets, badges, other hosts' sets hidden, empty state, disabled Start game, guest redirect, 360 px phone.
- [x] **Verify.** Unit, database, end-to-end, lint, types, build, and a look at the page on desktop and phone.
