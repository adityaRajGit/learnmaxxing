# Redesign — Plan

[Spec](../../specs/features/68-sticker-book.md). Everything collects on the `redesign` branch, so the live site never shows half old, half new.

- [x] **Base (#68).** `app/globals.css` with the tokens and the shared classes `card`, `btn`, `press`, `field`, `title`, `stamp`. `palette.ts` and its tests. Fonts in `app/layout.tsx`. `components/ui/`: `Sticker`, `Logo`, `SplitPage`, `Tabs`.
- [x] **Home, sign-in, character, privacy (#75).** Also `HostHeader` and `AvatarPicker`, which other screens use.
- [x] **Dashboard (#69).** One `Tabs` tab per topic, and `param` keeps the open one in the address. The tests open a topic's tab first.
- [x] **Join and lobby (#70).** `CodeTiles`. `PlayerList` as stickers. On a phone the nickname and Join come before the character options.
- [x] **Question, reveal, standings (#71).** `Book` lays out both screens. Standings slide sideways. `e2e/layout.spec.ts` presses every edge of every answer, and plays with 50 players.
- [x] **Results and review (#72).** The podium stays visible next to both tabs.
- [ ] **Set editor and imports (#73).**
- [ ] **Go live (#74).** All tests, a look at every screen at 360, 768, 1366 and 1920 px, merge into `main`, and one real game on the live site.
