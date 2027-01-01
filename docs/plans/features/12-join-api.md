# Story #12 — Plan

[Spec](../../specs/features/12-join-api.md). Builds on #11.

- [x] **Database.** Migration `20270101000005_join_game.sql`: `join_game` locks the game row, so joins happen one at a time and the 50 limit holds. Service role only. pgTAP tests for each phase and refusal.
- [x] **API wrapper.** `userRoute` in `lib/api/host-route.ts` accepts guests too; `hostRoute` is now built on it.
- [x] **API.** `lib/game/join.ts` and `POST /api/games/[code]/join`.
- [x] **Playwright (API).** `e2e/join-api.spec.ts`: guest and host join, returning, taken name, bad input, late join, and several people racing for the last place.
- [x] **Existing test.** `rls.test.sql` checked the first game in the table, which fails once other games exist. It now checks its own game.
- [x] **Verify.** Unit, database, end-to-end, lint, types, build.

Apply the new migration without losing local data: `npx supabase migration up`.
