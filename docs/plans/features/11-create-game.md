# Story #11 — Plan

[Spec](../../specs/features/11-create-game.md). Builds on #7.

- [x] **Database.** Migration `20270101000004_create_game.sql`: `create_game` checks the topic, counts the pool and inserts the game and host player. Only the service role may run it, because browsers have no access to game tables. pgTAP tests.
- [x] **Codes.** `lib/game/new-code.ts`: random code and a retry that only reacts to a taken code. Unit tests force collisions.
- [x] **API.** `lib/game/create.ts` and `POST /api/games`.
- [x] **Screens.** Connect `StartGameButton` and add a simple `/play/[code]` page.
- [x] **Playwright.** `e2e/create-game.spec.ts`: dashboard to game page, defaults in the database, other host's topic, guests, unknown code.
- [x] **Verify.** Unit, database, end-to-end, lint, types, build.

Apply the new migration without losing local data: `npx supabase migration up`.
