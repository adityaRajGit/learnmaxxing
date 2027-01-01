# Story #22 — Final ranking and play again

Part of [live game → Rankings](../03-live-game.md#rankings) and [UI style → Layout and motion](../05-ui-style-and-avatars.md#layout-and-motion) · Issue [#22](https://github.com/adityaRajGit/learnmaxxing/issues/22) · [Plan](../../plans/features/22-final-ranking.md)

## Intent

The game ends with a podium, and one tap starts the next round.

## Final ranking

1. **Podium** with the top 3: first in the middle and tallest, second left, third right. Players who share a rank stand equally high.
2. **Full table:** rank, character and nickname, score, correct answers out of those the player could answer, and average time on correct answers ("–" if there were none). Own row highlighted.
3. The podium rises, third place first, and confetti falls once. Neither happens with reduced motion, and there is no confetti if nobody scored.

Ending the game during a question keeps the answers already given, and that question counts as one the player could answer. If the game ended before the first question, a short message replaces the ranking.

## Play again

`POST /api/games/[code]/play-again` → `{ code }`

| Status | When |
|---|---|
| 201 | The code of the next game |
| 403 | "Only the host can do that." |
| 409 | "This game isn't over yet.", or "No playable questions in the selected sets." if they were deleted or unpublished |

- The new game has a new code, the same topic, sets, number of questions and time, and the host in its lobby with the same nickname and character.
- Sets that no longer exist are left out. The number of questions shrinks if there are fewer now.
- **A game has at most one open next game.** Pressing twice, or on two devices, gives the same code. Once that next game is over, Play again makes another.
- The host goes straight to the new lobby. If they come back to the old game, the button says "Go to the next game".

## Join next game

Everyone else on the old screen gets a **Join next game** button, which leads to the normal join step with their nickname and character filled in.

The code comes from the game state (`next_code`, finished games only), **not from a broadcast**. Anyone with the code can send on the channel, so a broadcast code could lead players into a stranger's game. It also means a player who was offline or reloads still gets the button. The separate `next_game` message is gone; the ordinary `state` message does the job.

## Out of scope

The Review tab (#23).
