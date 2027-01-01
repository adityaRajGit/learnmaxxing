# Story #21 — Reveal screen

Part of [live game → What players receive, per phase](../03-live-game.md#what-players-receive-per-phase) and [UI style → Layout and motion](../05-ui-style-and-avatars.md#layout-and-motion) · Issue [#21](https://github.com/adityaRajGit/learnmaxxing/issues/21) · [Plan](../../plans/features/21-reveal-screen.md)

## Intent

Everyone finds out the answer together, learns why, and sees how the ranking changed.

## What it shows

1. **Top:** "Answer 3 of 10" and the seconds until the game moves on.
2. **Own result:** "Correct! +870 points", "Wrong, no points", "No answer, no points", or "You play from the next question" for someone who joined during this reveal.
3. **Question**, then the **four tiles** in the same places as before. The correct one says "Correct answer". The player's own pick says "Your answer", with ✓ or ✗. Every tile says how many players picked it.
4. **Explanation**, if there is one.
5. **Standings** with this question's points, and ▲ 2, ▼ 1 or – for places gained or lost. Top 3 and your own row, with "Show all", as during the question.

## Motion

- The correct tile grows and the wrong ones fade.
- Standings rows slide from their old place to their new one.
- With reduced motion, everything is in its final place at once.

Wrong tiles fade to a dark background but keep a letter badge in their colour. Making them see-through would leave the text too faint to read.

## Accessibility

- Icons and words say what was right; colour never does alone.
- The result and the right answer are announced once to screen readers.
- Rank changes read as "up 2", "down 1" and "no change".

## Out of scope

The final ranking (#22) and the review (#23).
