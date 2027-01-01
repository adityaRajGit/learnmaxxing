# Story #16 — Lobby API

Part of [live game → Lobby settings](../03-live-game.md#lobby-settings-host-only-everyone-else-sees-them-read-only) · Issue [#16](https://github.com/adityaRajGit/learnmaxxing/issues/16) · [Plan](../../plans/features/16-lobby-api.md)

## Intent

The host sets up the game while friends arrive, and everyone sees the same settings.

## Endpoints

All work only in the lobby, answer 204 and then broadcast `state`.

| Request | Who | What |
|---|---|---|
| `PATCH /api/games/[code]` | host | Any of `{ topicId, setIds, questionCount, timePerQuestionSec }` |
| `PATCH /api/games/[code]/players/me` | player | `{ nickname, avatar }`, either or both |
| `DELETE /api/games/[code]/players/[playerId]` | host, or that player | Removes the player, or leaves |

## Settings rules

1. **Topic:** one the host can see with at least one usable published question. Changing it ticks all its sets with published questions and resets the question count to `min(10, pool)`.
2. **Sets:** general sets in the topic and the host's own sets in it. At least one stays ticked, and the ticked sets must have a published question between them.
3. **Questions:** 1 to the pool size. If new sets make the pool smaller, the count goes down to fit.
4. **Time each:** a whole number from 5 to 120.
5. Everything in one request is saved together or not at all.

## When content changes while the lobby is open

The pool isn't stored. Every read works it out again from the ticked sets that still exist in the topic, and shows `min(question_count, pool)`. So deleting a set, moving it to another topic or unpublishing questions needs no clean-up. With nothing left, the count shows 0 and the host picks again. Start (#18) must use the same rule.

Ceiling: editing questions doesn't broadcast. Other players see the new pool at the next lobby change or when they come back to the tab.

## State (`GET /state`) in the lobby

- Everyone: `settings` gains `pool` and `drafts` (drafts in the ticked sets, for the warning before Start).
- Host only: `lobby_options` with the `topics` they can pick and every usable set in the topic, ticked or not. Other players never see the names of unticked sets.

## Players

- Nickname and avatar follow the join rules. Both are fixed once the game starts.
- The host always plays, so the host can't leave or be removed.
- A removed player can join again with the link.

| Status | Message |
|---|---|
| 400 | "Pick 1 to N questions." · "Time must be 5 to 120 seconds." · "Tick at least one set." · "Nothing to change." · nickname and character messages from [#12](12-join-api.md) |
| 401 | No session |
| 403 | "Only the host can do that." · "Join this game first." |
| 404 | "Game not found." · "Topic not found." · "Set not found." · "Player not found." |
| 409 | "The game has already started." · "No playable questions in the selected sets." · "The host can't leave the game." · "That name's taken." |

## Out of scope

The lobby screen (#17), Start and End game (#18).
