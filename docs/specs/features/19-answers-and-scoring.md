# Story #19 — Answers and scoring

Part of [live game → Answering](../03-live-game.md#answering) · Issue [#19](https://github.com/adityaRajGit/learnmaxxing/issues/19) · [Plan](../../plans/features/19-answers-and-scoring.md)

## Intent

Players answer, and the database decides who was right and how fast. Nothing in a browser can change a score.

## `POST /api/games/[code]/answer` `{ question_index, choice_index }`

| Status | When |
|---|---|
| 200 `{ choice_index }` | Locked in. A repeated answer gets the **first** choice back, also after the reveal began |
| 400 | "Pick one of the four answers." |
| 401, 403, 404 | No session, "Join this game first.", "Game not found." |
| 409 | "Time's up." The question isn't the current one, or the deadline plus 500 ms has passed |

The reply never says whether the answer was right, or that it was the last one.

## Scoring

- `response_ms` = time since the phase started, from 0 to the full question time. It is taken when the answer reaches the database, before it waits for other answers, so a queue costs nobody points.
- Correct: `round(1000 × (1 − response_ms / question time / 2))`, so 1000 at once and 500 at the deadline. Wrong: 0.
- Score, correct count and total response time change together with the stored answer, or not at all. Response time only counts for correct answers.

## Ending a question early

When every player in the game has an answer, the same step moves to the reveal. Everyone counts, online or not, late joiners included. The game row is locked, so two last answers arriving together cause one reveal.

## Broadcasts

`answered` `{ question_index, player_id }` for a new answer, or `state` when it ended the question. A repeated answer sends nothing.

## Out of scope

Answer buttons and the "who answered" row (#20).
