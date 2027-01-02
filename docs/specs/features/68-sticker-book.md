# Redesign — Sticker Book

Replaces the look in [UI style → Visual style](../05-ui-style-and-avatars.md#visual-style) · Issues #68 to #75 · [Plan](../../plans/features/68-sticker-book.md)

## Intent

The site should use the whole screen on a computer, be easy to play with one thumb on a phone, and feel more like a game when you press things. The look is a sticker book: squared paper, thick dark outlines, hard shadows, big type, and every character is a sticker.

Chosen on 2027-01-02 from three designs: A "Stage Night" (today's purple as a theatre), **B "Sticker Book"**, C "Race Day" (soft 3D, standings as a race).

## What stays the same

Features, texts, scoring, characters, letters A to D, keys 1 to 4, and the database. The answer never shows before the reveal.

## Rules

1. **The whole screen.** On a computer the question, answers and standings are visible together, and topics use the full width.
2. **Phones from 360 px.** No sideways scrolling. An ordinary question and its four answers fit 360 × 640 without scrolling.
3. **Laptops.** The same fits a 1366 × 650 window.
4. **Things react.** Buttons lift under the pointer and press down. Your answer gets a "Locked in" stamp. The timer turns red for the last 5 seconds. Players pop in when they join, and slide when ranks change.
5. **A press on the very edge counts.** A button that moves can slip out from under the pointer, and then the browser drops the click. So a pressed button also catches presses in a small area around it.
6. **Readable in a classroom.** The game code is as wide as the screen in the lobby.
7. **For everyone.** WCAG AA contrast, a visible focus ring, 44 px targets, and nothing moves with reduced motion.

Not included: sound, vibration, dark mode.

## Values

The tokens are in `app/globals.css`, and `lib/theme/palette.ts` has a copy for the contrast tests.

| Token | Colour | Used for |
|---|---|---|
| `paper`, `grid` | `#e8f1ff`, `#cfe0f7` | The squared background, 28 px squares |
| `ink` | `#15161e` | All text, outlines and shadows |
| `accent` | `#ffd60a` | The main action, you, the timer |
| `pop` | `#ff7a5c` | The second action and labels |
| `answer-a` to `answer-d` | `#ff9385` `#6fd6c2` `#ffcf4a` `#bda8ff` | The answers, always with ink text and their letter. Also topic sheets and code tiles |
| `sky` | `#9fd0ff` | The sixth code tile |
| `cream` | `#fff8d6` | The box for the game code |
| `rule`, `fold` | `#b9cbe6`, `#8ea6c8` | Lines in lists, and the fold of the book |
| `focus` | `#2557d6` | Focus ring, 4 px wide and 4 px away |
| `good`, `bad` | `#14653a`, `#b3261e` | Right and wrong, and errors. Only on white or paper |

- **Type:** Bricolage Grotesque 800 for titles, codes and numbers, Lexend for the rest.
- **Box:** 3 px ink outline, 14 px corners, and a hard shadow of 6 px (4 for small things, 8 or 10 for big ones).
- **Button:** at least 52 px tall (44 for small ones). It lifts 2 px under the pointer and presses down onto its shadow.
- **Sticker:** a character with a white outline and a soft shadow, turned a few degrees.

## Screens

| Screen | Computer | Phone |
|---|---|---|
| Home | Huge headline, stickers, one wide bar for the code | Headline, stickers, code card |
| Sign-in, character, new set, imports | Title and explanation on the left, form on the right | One column |
| Dashboard | A notebook tab per topic opens its sheet. Recent games and imports on the right | The tabs scroll sideways, the rest is below |
| Lobby | Code across the top, stickers with names, settings card | Code, settings, stickers |
| Question and reveal | An open book: question left, answers right, standings along the bottom | Question card, four answer rows, standings |
| Standings | The first 7 and you | The first 3 and you |
| Results | Podium and next game left, tabs for ranking and review right | The same in one column |
| Set editor | Details left, questions right | One column |

"Show all" in the standings lists everyone, as before. Opening a topic puts it in the address, so Back returns to the same tab.
