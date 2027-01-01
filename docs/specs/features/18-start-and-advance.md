# Story #18 — Start and advance

Part of [live game → Phases and timing](../03-live-game.md#phases-and-timing) · Issue [#18](https://github.com/adityaRajGit/learnmaxxing/issues/18) · [Plan](../../plans/features/18-start-and-advance.md)

## Intent

The host starts the game and it runs by itself. Any browser can ask to move on; the database decides whether it is time, and does it once.

## Endpoints

| Request | Who | Answer |
|---|---|---|
| `POST /api/games/[code]/start` `{}` | host | 204 |
| `POST /api/games/[code]/advance` `{ status, index }`, the phase the caller sees | any player | 200 `{ advanced }` |
| `POST /api/games/[code]/end` `{}` | host | 204, also when already finished |

Each real change broadcasts `state`. An `advance` that changes nothing doesn't.

## Start

In one atomic step: pick `min(question_count, pool)` random published questions from the ticked sets that still exist, in random order, copy them into `game_questions`, and go to `starting` for 3 seconds. With no questions left the game stays in the lobby: "No playable questions in the selected sets." A second Start gets "The game has already started."

The game plays from the copies, so editing or deleting a set changes nothing in it.

## Advance

It changes the phase only if the game is still in the phase the caller saw **and** the deadline has passed.

| From | To | Grace | New deadline |
|---|---|---|---|
| `starting` | `question` 0 | 0 | time per question |
| `question` i | `reveal` i | 500 ms | 8 s with an explanation, else 5 s |
| `reveal` i | `question` i+1, or `finished` | 0 | time per question, or none |

The game row is locked first, so calls take turns and only the first one matches. `move_phase` holds the rules and can skip the deadline, which #19 needs when everyone has answered.

## In the browser

- It calls `advance` when the countdown reaches 0, and 600 ms later during a question. It waits a little longer when its clock reading is less exact, so it isn't early.
- Then it fetches the state. If the phase is still the same it tries again every 2 seconds.

## End game and abandoned games

- The host can end the game in any phase. Answers already given count. The button asks first, because it can't be undone.
- A **started** game with no phase change for 60 minutes is finished the next time anyone opens it. Lobbies stay open, so a link can be shared long before the game.

## On screen for now

"Get ready…", "Question 2 of 10", "Answer 2 of 10" and "Game over", with the countdown and players. #20 to #22 add the real screens.

## Out of scope

Answers, scoring and ending a question early (#19).
