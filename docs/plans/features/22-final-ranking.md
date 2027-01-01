# Story #22 — Plan

[Spec](../../specs/features/22-final-ranking.md). Builds on #21.

- [x] **Migration** `20270101000010_play_again.sql`: `games.next_game_id`, `play_again`, and `next_code` in `game_data`. Tests in `supabase/tests/play_again.test.sql`.
- [x] **Server.** `lib/game/play-again.ts` with a fresh code, the route, and `next_code` in the state for finished games.
- [x] **Realtime.** Remove the `next_game` message. Update the live game spec.
- [x] **Screen.** `FinalScreen` with podium, table and confetti, and `NextGame` with the buttons.
- [x] **Playwright.** `e2e/final-screen.spec.ts`: ranking, ending mid-question, play again in two browsers, the API's refusals, reduced motion, and a 360 px phone.
- [x] **Verify.** Unit, database, end-to-end, lint, types, build, and a look at the phone screenshots.
