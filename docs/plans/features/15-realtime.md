# Story #15 — Plan

[Spec](../../specs/features/15-realtime.md). Builds on #14.

- [x] **Messages.** `lib/game/messages.ts`: channel name and event types, shared by server and browser.
- [x] **Server.** `lib/game/announce.ts`: sends one message after the response. The join route uses it.
- [x] **Clock.** `lib/game/clock.ts`: plain functions for the offset and seconds left. Unit tests.
- [x] **Browser.** `lib/game/follow.ts`: connection, fetching and the 2-second fallback, without React so it can be unit tested. `lib/game/use-game.ts` wraps it in hooks.
- [x] **Page.** `GameScreen` on `/play/[code]`.
- [x] **Live specs.** 01 and 03 now say that broadcasts only signal.
- [x] **Playwright.** `e2e/realtime.spec.ts`: three browsers in sync (one with a wrong clock), realtime blocked, reconnect, fake messages, message contents.
- [x] **Verify.** Unit, database, end-to-end, lint, types, build.
