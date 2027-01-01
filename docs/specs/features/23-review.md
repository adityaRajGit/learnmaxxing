# Story #23 — Question review

Part of [live game → Review](../03-live-game.md#review-after-the-final-ranking) · Issue [#23](https://github.com/adityaRajGit/learnmaxxing/issues/23) · [Plan](../../plans/features/23-review.md)

## Intent

After a game, each player sees what they got wrong and why. That is the point of studying this way.

## On screen

A finished game has two tabs, **Ranking** and **Review**. The review loads when it is first opened.

- **Top:** "You: 7/10" and the filter **Only my mistakes**.
- **Per question**, in play order: the number, how it went for you, the text, the four options, the explanation, and the group result.
- **How it went:** "Right", "Wrong", "No answer", or "Joined later" for questions before you joined.
- The correct option says "Correct answer". Your own pick says "Your answer".
- **Group result:** "2 of 4 right", with the characters of the players who had it right (the first 8, then "+3"). It counts only players who could answer that question.
- **Only my mistakes** keeps wrong answers and questions you left unanswered. Questions from before you joined aren't mistakes.

If the game was ended early, only the questions that were shown appear.

## `GET /api/games/[code]/review`

| Status | When |
|---|---|
| 200 | `{ questions: [{ index, text, options, correct_index, explanation, result, choice_index, right, could_answer }] }`. `result` is `right`, `wrong`, `no_answer` or `joined_later`; `right` holds player ids |
| 401 | No session |
| 403 | "Join this game first." for anyone who didn't play |
| 404 | "Game not found." |
| 409 | "This game isn't over yet.", so answers can't be read during a game |

It is separate from the state, because a long game's review is large and never changes, while the state is fetched often.

The review works at the same link forever, in any browser with the same account or guest session. It reads the game's own copies of the questions, so editing or deleting a set later changes nothing.

## Accessibility

Tabs follow the usual keyboard pattern: arrow keys switch, Tab moves into the content. Results are icons with words.

## Out of scope

The list of recent games (#24).
