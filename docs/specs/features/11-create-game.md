# Story #11 — Create a game

Part of [live game → Creating a game](../03-live-game.md#creating-a-game) · Issue [#11](https://github.com/adityaRajGit/learnmaxxing/issues/11) · [Plan](../../plans/features/11-create-game.md)

## Intent

One tap on a dashboard topic gives the host a game with a code to share.

## Requirements

1. `POST /api/games` with `{ topicId }` creates a game in the `lobby` and answers 201 `{ code }`.
2. **Defaults:** every usable set in the topic, `min(10, pool)` questions, 20 seconds each. A set is usable when it is general or the host's own, and has at least one published question. The pool is the published questions in those sets.
3. **Code:** 6 characters from the existing alphabet, chosen with a secure random generator. The database keeps codes unique forever. If a code is taken, the server tries another, up to 5 times.
4. **The host plays too.** They are added as a player with their saved character, and their saved nickname or the first part of their email.
5. The game and the host's player row are saved together or not at all.
6. **Start game** on the dashboard creates the game and opens `/play/[code]`. Failures show next to the button.

| Status | When |
|---|---|
| 401 | Guest or signed-out visitor |
| 404 | The topic doesn't exist or belongs to another host |
| 409 | "No playable questions in this topic." |

## The `/play/[code]` page for now

It shows the code to players in the game, and "Game not found." for an unknown code. #13 adds joining and #17 the lobby.

## Acceptance checks

- A code collision retries instead of failing.
- Guests can't create games.
- The pool only counts published questions the host may use: no drafts, and no other host's sets.

## Out of scope

Changing the settings (#16) and joining (#12).
