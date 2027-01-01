# Story #13 — Plan

[Spec](../../specs/features/13-join-screen.md). Builds on #12.

- [x] **Page.** `/play/[code]` picks the screen on the server, so a returning player never sees the form.
- [x] **Form.** `app/play/[code]/JoinForm.tsx`: guest sign-in once per visit, `AvatarPicker`, nickname, `saveProfile` after joining.
- [x] **Playwright.** `e2e/join-screen.spec.ts`: guest from the home page, second game, returning player, host account, taken name, closed game, 360 px phone. `newGame` moves to `e2e/helpers.ts`.
- [x] **Verify.** Unit, database, end-to-end, lint, types, build, and a look at the page.
