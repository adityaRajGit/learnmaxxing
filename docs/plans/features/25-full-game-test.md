# Story #25 — Plan

[Spec](../../specs/features/25-full-game-test.md). Builds on #21 to #24.

- [x] **Match every acceptance check and edge case to a test.** Missing: a whole game in several browsers, leaks in everything a browser receives, the host or everyone disconnecting, a game with one question, and joining during the last question.
- [x] **Playwright.** `e2e/full-game.spec.ts` covers those.
- [x] **Prove the leak check works.** Put the answer into the question state on purpose, see the test fail, and take it out again.
- [x] **Verify.** Unit, database, end-to-end, lint, types, build.
