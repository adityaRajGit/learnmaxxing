# Story #16 — Plan

[Spec](../../specs/features/16-lobby-api.md). Builds on #12, #14 and #15.

- [x] **Database.** Migration `20270101000007_lobby.sql`: `usable_sets`, `update_lobby`, `update_player`, `remove_player`, and `game_data` with the pool and the host's options. Each write locks the game row, so it can't overlap a join or Start. pgTAP tests.
- [x] **Rules.** `lib/game/state.ts` works out the pool and hides the host's options from others. Unit tests.
- [x] **API.** `lib/game/lobby.ts` and three routes. `lib/game/refusals.ts` turns database refusals into messages, shared with join.
- [x] **Playwright (API).** `e2e/lobby-api.spec.ts`.
- [x] **Verify.** Unit, database, end-to-end, lint, types, build.

Apply the new migration without losing local data: `npx supabase migration up`.
