# Story #13 — Join screen

Part of [live game → Joining](../03-live-game.md#joining) · Issue [#13](https://github.com/adityaRajGit/learnmaxxing/issues/13) · [Plan](../../plans/features/13-join-screen.md)

## Intent

Under 30 seconds from opening the link to being in the game.

## What `/play/[code]` shows

| Visitor | Screen |
|---|---|
| Already a player in this game | The game (a simple "You're in" until #17) |
| Anyone else, while joining is open | The join form |
| Anyone else, from the last reveal on | "This game is finishing. Wait for the next round." |
| Unknown code | "Game not found." |

## Join form

1. The character picker, with a character already chosen: last time's, or a random one.
2. A nickname box, filled in from last time. Signed-in hosts who never saved one get the first part of their email.
3. **Join game**, and "Sharing a device? Use a private window."

- Someone without a session is signed in as a guest when the form opens. Signed-in hosts keep their account.
- If guest sign-in fails, tapping **Join game** tries again.
- Refusals from the join API (#12), such as "That name's taken.", show above the button and nothing typed is lost.
- After joining, the character and nickname are saved to the user's profile. If that save fails, the player is still in the game.

## Acceptance checks

- A guest joins with the random character in one tap after typing a name.
- A second game in the same browser has both filled in.
- A returning player skips the form.

## Out of scope

The lobby (#17), and the CAPTCHA that production needs for guest sign-in.
