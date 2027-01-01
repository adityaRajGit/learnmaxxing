# Story #20 — Question screen

Part of [live game → Flow at a glance](../03-live-game.md#flow-at-a-glance) and [UI style → Layout and motion](../05-ui-style-and-avatars.md#layout-and-motion) · Issue [#20](https://github.com/adityaRajGit/learnmaxxing/issues/20) · [Plan](../../plans/features/20-question-screen.md)

## Intent

Players read, tap once, and see who else has answered. It has to work with one thumb on a phone.

## Starting

"Get ready…" with 3, 2, 1 in large type.

## Question

1. **Top:** "Question 3 of 10" and the timer.
2. **Question** on a white card.
3. **Four tiles** in a 2×2 grid, at least 56 px tall. Each keeps its colour and its letter, A to D. On an ordinary question all four fit a 360 × 640 phone without scrolling.
4. **Answering:** tap a tile or press 1 to 4. The tile locks at once with "Locked in", and the others can't be chosen any more. If the answer didn't arrive, the tile unlocks and the reason shows, so the player can try again. Trying again is safe: the server keeps the first answer.
5. **Answered 2/3:** every player's character, with a tick once they have answered.
6. **Standings** as of the last reveal: top 3 and your own row, highlighted. "Show all" lists everyone.
7. The game code in small type for late joiners, and End game for the host.

A refresh brings back the time left, the score and the locked answer, because all of it comes from the state.

## Accessibility

- Letters and text carry the meaning; colour never does alone.
- Tiles are real buttons with `aria-pressed` and `aria-keyshortcuts`. They stay focusable after locking.
- "Locked in" is announced. The countdown isn't, because it would talk over the question.
- The press bounce is off with reduced motion.

`advance` at 0 already came with [#18](18-start-and-advance.md#in-the-browser).

## Out of scope

The reveal (#21) and the final ranking (#22).
