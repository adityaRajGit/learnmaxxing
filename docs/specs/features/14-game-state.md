# Story #14 — Game state without leaks

Part of [live game → What players receive, per phase](../03-live-game.md#what-players-receive-per-phase) · Issue [#14](https://github.com/adityaRajGit/learnmaxxing/issues/14) · [Plan](../../plans/features/14-game-state.md)

## Intent

Every game screen loads from one endpoint, and nobody can find a correct answer early by reading its response.

## `GET /api/games/[code]/state`

| Status | When |
|---|---|
| 200 | The caller is a player in the game |
| 401 | No session |
| 403 | "Join this game first." No game data is included |
| 404 | "Game not found." |

Always included: `server_now` (the database clock, which also sets the deadlines), `code`, `status`, `question_count`, `time_per_question_sec`, `current_index`, `phase_deadline`, `players` (id, nickname, avatar, host or not) and `you` (own id, host or not, `joined_at_index`, own answer).

| Phase | Also included |
|---|---|
| `lobby` | `settings`: topic name and icon, ticked sets with their published counts |
| `starting` | nothing more |
| `question` | `question` (text and options), `answered` (ids of players who answered), `standings` as of the last reveal, own locked choice |
| `reveal` | `question`, `reveal` (correct index, explanation, picks per option), own result and points, `standings` with `rank_change` |
| `finished` | final `standings` with correct answers, questions each player could answer, and average response time on correct answers |

## Never sent before the reveal

The correct index, the explanation, anyone's correctness or points for the current question, and any future question. Scores are stored as soon as an answer arrives (#19), so during a question the standings leave out the current question's points.

## Standings

Sorted by score (high first), then total response time (low first), then join time. Players equal on score and time share a rank: 1, 1, 3.

## Consistency

All data comes from one database query. Separate reads could mix two moments, for example an old phase with new scores, which would give away who was right.

## Shared function

`publicState` builds the part that is the same for everyone, and is safe to broadcast (#15). `playerState` adds `you`.

## Out of scope

Broadcasting (#15), the host's list of sets to tick (#16), treating an idle game as finished (#18), and the review (#23).
