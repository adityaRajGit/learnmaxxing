# Story #20 — Plan

[Spec](../../specs/features/20-question-screen.md). Builds on #17 and #19.

- [x] **Frame.** `Framed` (large code and white card) moves from the page into its own component, so the question can use the whole screen.
- [x] **Screens.** `QuestionScreen`, `Standings` and `Countdown`. `GameScreen` picks them by phase.
- [x] **Playwright.** `e2e/question-screen.spec.ts`: tapping and keys, refresh, a failed request, who answered, standings, and a 360 × 640 phone.
- [x] **Verify.** Unit, database, end-to-end, lint, types, build, and a look at the phone screenshots.
