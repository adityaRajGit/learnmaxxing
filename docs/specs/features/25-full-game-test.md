# Story #25 — A full live game across several browsers

Part of [live game → Acceptance checks](../03-live-game.md#acceptance-checks) · Issue [#25](https://github.com/adityaRajGit/learnmaxxing/issues/25) · [Plan](../../plans/features/25-full-game-test.md)

## Intent

Sync, late joining and answer leaks only show up with several players at once. This story plays a whole game in real browsers, and lists the test behind every promise in the live game spec.

## `e2e/full-game.spec.ts`

1. **A whole game.** A host starts from the dashboard and two guests join by link. They play three questions by tapping. One refreshes after answering, a fourth player joins during question 2, and a fifth is refused during the last reveal. Each player checks the ranking and their own review.
2. **No leaks.** All four browsers record every response and realtime message of that game. An answer, explanation or points may appear only in a `reveal` state, and only for that question, or in the review after the game.
3. **Disconnects.** The host closes the browser and the game goes on. Then everyone leaves: the game waits, and goes on when a player comes back. The host returns with their score and the End game button.
4. **The smallest game.** One question, with a player who joins while it is being answered.

## Acceptance checks

| Check | Test |
|---|---|
| 3 browsers see the same question | `full-game` |
| Countdowns within about 0.5 s | `realtime`: three browsers count down together |
| Nothing contains the correct answer before the reveal | `full-game` in browsers, `game-state` for the API, `state.test.ts` |
| Early `advance` does nothing; 10 calls at once cause one transition | `phases` |
| Everyone answering causes an immediate reveal | `full-game`, `answers` |
| About 1000 points at 0 s, 500 at the deadline, 0 if wrong | `submit_answer.test.sql`, `answers` |
| Two games pick different random questions | `phases` |
| Joining late: 0 points, can answer, "Joined later" in the review | `full-game`; `review` for question 4 |
| Joining during the last reveal is refused | `full-game`, `join-api`, `join-screen` |
| The review shows own and group results, and the filter works | `review`, `full-game` |
| Results and review still open days later | `review` |
| Codes never repeat | unique constraint, `new-code.test.ts` |

## Edge cases

| Case | Test |
|---|---|
| Refresh during a question | `question-screen`, `full-game` |
| Answer after the deadline and grace | `submit_answer.test.sql`, `answers` |
| Host disconnects | `full-game` |
| Everyone disconnects | `full-game`; after 60 minutes: `phases` |
| `advance` from several browsers at once | `phases` |
| Set deleted during a game | `phases` |
| Set deleted while in the lobby | `lobby-api` |
| Joining during the last question | `full-game` |
| One question in the pool | `full-game` |
| Host ends the game during a question | `final-screen` |

## Out of scope

Real phones on a real network. That needs the hosted app (#10).
