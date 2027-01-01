# Story #24 — Plan

[Spec](../../specs/features/24-recent-games.md). Builds on #22.

- [x] **Migration** `20270101000012_recent_games.sql`: `recent_games` finds the games and their winners in one query. Tests in `supabase/tests/recent_games.test.sql`.
- [x] **Server.** `lib/game/recent.ts`, loaded next to the topics.
- [x] **Screen.** `RecentGames` on the dashboard, and `LocalDate` for the viewer's time zone.
- [x] **Playwright.** `e2e/recent-games.spec.ts`: hosted and joined games, every ending, a deleted topic, other people's games, the limit, the link, and a 360 px phone.
- [x] **Verify.** Unit, database, end-to-end, lint, types, build, and a look at the phone screenshot.
