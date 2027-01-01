# Story #12 — Join API

Part of [live game → Joining](../03-live-game.md#joining) · Issue [#12](https://github.com/adityaRajGit/learnmaxxing/issues/12) · [Plan](../../plans/features/12-join-api.md)

## Intent

Friends join with a nickname and no account, including after the game has started.

## Requirements

1. `POST /api/games/[code]/join` with `{ nickname, avatar }` works for guests and signed-in hosts. It answers `{ player }` with the id, nickname, avatar, `joined_at_index` and score: 201 for a new player, 200 for a returning one.
2. **Returning players** get their existing row back unchanged, in any phase, even if they send another name or none.
3. **Nickname:** 1–20 characters after trimming, unique in the game ignoring case. **Avatar:** a valid code such as `3-0-5`.
4. **Late joiners** start at 0 points. `joined_at_index` is:

| Phase | `joined_at_index` |
|---|---|
| `lobby`, `starting` | 0 |
| `question` | the current question |
| `reveal` | the next question |

5. Joining closes when the last question's reveal begins.
6. A game holds at most 50 players, even when several people join at once.

| Status | Message |
|---|---|
| 400 | "Nickname must be 1–20 characters." or "Pick a valid character." |
| 401 | "Sign in to do that." (no session, not even a guest one) |
| 404 | "Game not found." |
| 409 | "That name's taken." · "This game is full." · "This game is finishing. Wait for the next round." |

## Acceptance checks

- A taken name and an unknown code give the messages above.
- Joining during question 4 of 10 stores index 3, so that player can answer question 4.
- `9-0-0` is rejected.

## Out of scope

The join screen (#13), returning the full game state (#14), telling the lobby about the new player (#15), and treating an idle game as finished (#18).
