# Story #17 — Plan

[Spec](../../specs/features/17-lobby-screen.md). Builds on #13, #15 and #16.

- [x] **Live state.** `followGame` also offers `refresh` (to show a saved change at once) and `gone` (no longer a player).
- [x] **Shared form.** `PlayerForm` comes out of `JoinForm`, so joining and editing look the same.
- [x] **Screen.** `Lobby`, `LobbySettings`, `PlayerList` in `app/play/[code]/`. `GameScreen` picks the screen for the phase.
- [x] **Saving.** Settings save one after another, so quick taps can't arrive in the wrong order.
- [x] **Playwright.** `e2e/lobby-screen.spec.ts` with host and player browsers side by side, and on a 360 px phone.
- [x] **Verify.** Unit, database, end-to-end, lint, types, build.
