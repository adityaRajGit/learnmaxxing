# Story #23 — Plan

[Spec](../../specs/features/23-review.md). Builds on #22.

- [x] **Migration** `20270101000011_game_review.sql`: `game_review` checks the caller and the phase, and returns the whole review in one query. Tests in `supabase/tests/game_review.test.sql`.
- [x] **Server.** `lib/game/review.ts` and the route.
- [x] **Screen.** `Tabs`, and `Review` inside `FinalScreen`.
- [x] **Playwright.** `e2e/review.spec.ts`: every result, joining at question 4, the filter, reopening days later, outsiders, keyboard, and a 360 px phone.
- [x] **Verify.** Unit, database, end-to-end, lint, types, build, and a look at the phone screenshots.
