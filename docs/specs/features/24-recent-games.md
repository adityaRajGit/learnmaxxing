# Story #24 — Recent games

Part of [question management → Dashboard](../02-question-management.md#dashboard-dashboard) · Issue [#24](https://github.com/adityaRajGit/learnmaxxing/issues/24) · [Plan](../../plans/features/24-recent-games.md)

## Intent

Hosts get back to past rankings and reviews without keeping links.

## What it shows

A **Recent games** card below the topics, with the last 20 games the signed-in user hosted or joined, most recent activity first. Without any games the card isn't there.

Each row links to `/play/[code]` and has:

- the topic's icon and name, or "Deleted topic"
- the code and the date, in the viewer's own time zone
- how it ended:

| Game | Shown |
|---|---|
| Finished | "Winner: Riya" with their character. If first place is shared, "Winners: Riya, Sam" |
| Finished, but nobody scored | "No winner" |
| In the lobby | "In the lobby" |
| Started and not over | "Playing now" |

Games still open are listed too, so a host who closed the tab can get back. A started game that nobody touched for an hour counts as finished, as everywhere else.

## Privacy

Only games with a player row of the signed-in user are read, on the server. Guests have no dashboard.

## Out of scope

Searching, deleting games, and more than 20.
