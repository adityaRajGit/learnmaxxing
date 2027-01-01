# Story #21 — Plan

[Spec](../../specs/features/21-reveal-screen.md). Builds on #20. The server already sends everything needed (#14).

- [x] **Shared tiles.** Letters and colours move to `tiles.ts`.
- [x] **Screen.** `RevealScreen`, and rank changes in `Standings`.
- [x] **Motion.** Three keyframe animations in `globals.css`. The resting styles are the final state, so the existing reduced-motion rule is enough.
- [x] **Playwright.** `e2e/reveal-screen.spec.ts`: right, wrong, no answer and joined later, picks, explanation, rank changes, reduced motion, and a 360 px phone.
- [x] **Verify.** Unit, database, end-to-end, lint, types, build, and a look at the phone screenshots.
