# Story #18 — Plan

[Spec](../../specs/features/18-start-and-advance.md). Builds on #14 to #17.

- [x] **Database.** Migration `20270101000008_phases.sql`: `start_game`, `move_phase`, `advance_game`, `end_game`, `close_abandoned_game`, and `game_data` says when a game is abandoned. pgTAP tests.
- [x] **Server.** `lib/game/change.ts` (find the game, run a function, announce) comes out of `lobby.ts`. `lib/game/phases.ts` and three routes.
- [x] **Abandoned games.** `findGame` and `loadGameData` close them, so every page and route sees `finished`.
- [x] **Browser.** `followGame` calls `advance` at 0. Unit tests.
- [x] **Page.** Phase titles and End game.
- [x] **Playwright.** `e2e/phases.spec.ts`: a whole game in two browsers, 10 calls at once, early calls, random picks, a deleted set, end and abandon.
- [x] **Verify.** Unit, database, end-to-end, lint, types, build.

Apply the new migration without losing local data: `npx supabase migration up`.
