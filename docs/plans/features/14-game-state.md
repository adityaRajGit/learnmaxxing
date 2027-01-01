# Story #14 — Plan

[Spec](../../specs/features/14-game-state.md). Builds on #12.

- [x] **Database.** Migration `20270101000006_game_data.sql`: `game_data(code)` returns the raw data in one read. It includes the correct answer, so only the service role may call it. pgTAP tests.
- [x] **Rules.** `lib/game/state.ts`: plain functions that build each phase from an explicit list of fields. Unit tests search the whole output for leaks.
- [x] **API.** `lib/game/load-state.ts` and `GET /api/games/[code]/state`.
- [x] **Playwright (API).** `e2e/game-state.spec.ts`: each phase on a real game, outsiders, and a search of the raw response for leaks.
- [x] **Verify.** Unit, database, end-to-end, lint, types, build.

Apply the new migration without losing local data: `npx supabase migration up`.
