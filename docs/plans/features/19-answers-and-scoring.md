# Story #19 — Plan

[Spec](../../specs/features/19-answers-and-scoring.md). Builds on #18.

- [x] **Database.** Migration `20270101000009_submit_answer.sql`: `submit_answer` locks the game, checks, scores, and calls `move_phase` when everyone has answered. pgTAP tests.
- [x] **API.** `lib/game/answer.ts` and `POST /api/games/[code]/answer`.
- [x] **Playwright (API).** `e2e/answers.spec.ts`: scores by speed, repeats, races, late answers, leaks and broadcasts.
- [x] **Verify.** Unit, database, end-to-end, lint, types, build.

Apply the new migration without losing local data: `npx supabase migration up`.
