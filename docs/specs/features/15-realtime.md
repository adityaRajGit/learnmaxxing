# Story #15 — Realtime updates and countdown sync

Part of [live game → Realtime](../03-live-game.md#realtime) · Issue [#15](https://github.com/adityaRajGit/learnmaxxing/issues/15) · [Plan](../../plans/features/15-realtime.md)

## Intent

Everyone in a game sees the same thing at the same time, within about half a second, and a broken connection never stops the game.

## Broadcasts only signal

The channel `game:{code}` is public: anyone with the code can read it **and send on it**. So messages never carry the game itself. They say that something changed, and each browser fetches the truth from `GET /api/games/[code]/state`.

| Event | Payload | What the browser does |
|---|---|---|
| `state` | `{}` | Fetches the state |
| `answered` | `{ question_index, player_id }` | Marks that player as answered, without a fetch |
| `next_game` | `{ code }` | Offers the next game |

- The server sends after a successful write and after its response. A failed send is logged and never fails the request.
- A fake `state` costs one fetch. Fetches run one at a time and start at least 250 ms apart, so a flood can't pile up.
- A fake `answered` can show a wrong tick until the next fetch. It can't change a score, the question or the phase.
- A fake `next_game` can offer a wrong code. Joining still takes a tap. #22 should confirm the code with the server.

Joining is the only write so far that sends one. #16, #18, #19 and #22 use the same function.

## When the browser fetches

- On load, on every (re)connect, and when the tab becomes visible.
- On a `state` message.
- Every 2 seconds while realtime is down or the last fetch failed. It stops after 401, 403 or 404, which a retry won't fix.
- A fetch gives up after 5 seconds, so one stuck request can't freeze the game.

## Presence

Each browser tracks itself under its player id. While realtime is down nobody is shown as online or offline, because we can't know.

## Countdown sync

- `offset = server_now − the middle of the request`, in the browser's own clock.
- The estimate can be wrong by at most half the request time, so the one from the fastest request is kept. A newer one replaces it when the two can't both be right, which means the device's clock was changed.
- Seconds shown = time to `phase_deadline` on the server clock, rounded up, never below 0.

## On screen for now

`/play/[code]` shows the players with online or offline, and the countdown when a phase has a deadline. #17 and #20 replace this with the real screens.

## Out of scope

Calling `advance` at 0 (#18) and the real lobby and question screens (#17, #20).
