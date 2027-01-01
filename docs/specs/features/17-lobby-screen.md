# Story #17 — Lobby screen

Part of [live game → Lobby settings](../03-live-game.md#lobby-settings-host-only-everyone-else-sees-them-read-only) · Issue [#17](https://github.com/adityaRajGit/learnmaxxing/issues/17) · [Plan](../../plans/features/17-lobby-screen.md)

## Intent

Players gather here. The host shares the code and sets up the game; everyone watches it change live.

## Everyone sees

1. The game code and **Copy link**, which copies the full `/play/CODE` address. If the browser refuses, the address appears so it can be copied by hand.
2. **Players (n):** character, nickname, "host" and "you" labels, and online or offline in words as well as colour.
3. **Edit** on their own row opens the same character and nickname form as joining. Save shows on every screen within about a second, and fills in the next game's join form.

## The host sees

- **Topic**, **Sets** (each with its published count), **Questions** ("of N") and **Seconds each**. Topic and sets save on change; the numbers save on Enter or when leaving the box, moved into the allowed range.
- A choice shows at once. If the server refuses it, the old value comes back with the reason.
- The last ticked set can't be unticked: "Tick at least one set."
- "2 drafts won't be included." when ticked sets contain drafts.
- **Remove** next to every other player.
- **Start game**, disabled while no questions are available. It waits for unsaved settings first. The server side comes in #18.

## Players see

- The settings as text: "Chemistry · 10 questions · 20 s each", and the set names.
- "Waiting for the host to start…"
- **Leave game**, which goes to the home page.

## Losing your place

A player the host removed sees "You're no longer in this game." and **Join again**.

## Acceptance checks

- An avatar change shows on other screens within about a second.
- Start is disabled when the pool is empty.
- Everything fits a 360 px phone, also with the longest names.

## Out of scope

Starting the game (#18) and every later screen (#20 to #23).
