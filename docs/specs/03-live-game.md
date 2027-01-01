# 03 — Live game

Status: **approved** · 2026-12-14 · rev 2 · Part of [overview](00-overview.md) · Tables in [01](01-data-model-and-security.md)

## Intent

A study group plays live. Everyone sees the same question at the same moment and races a shared timer. After each question everyone sees the answer and the updated rankings. The game ends with a final ranking and a question-by-question review.

## Flow at a glance

```
Lobby    Code K7Q2PX  [Copy link]                      Players (3)
         Topic:     [Chemistry ▾]                      ● You (host)
         Sets:      ☑ General Chemistry (120)          ● Riya        [Remove]
                    ☑ Prof's Unit 3 notes (28)         ○ Sam offline [Remove]
         Questions: [10] of 148   Time each: [20 s]              [Start]
Starting "Get ready…" 3 · 2 · 1
Q 3/10   ⏱ 12s   "Which gas is produced at the anode?"   [H₂] [O₂] [Cl₂] [N₂]
         Answered: 2/3 ✓Riya ✓You      Standings: 1. Riya 2,840  2. You 2,610  3. Sam 1,900
Reveal   ✅ O₂   "Oxidation occurs at the anode…"   picks: H₂ 1 · O₂ 2
         1. Riya 3,720 –   2. You 3,480 –   3. Sam 1,900 –
Final    🥇 Riya 7,920  🥈 You 7,450  🥉 Sam 5,300     [Ranking] [Review]
```

## Creating a game

- **Start game** on a dashboard topic → server creates `games` row: `status = lobby`, a code that is **unique forever**, `host_id`, `topic_id`, `set_ids` = all sets usable in that topic, `question_count = min(10, pool)`, `time_per_question_sec = 20`.
- The host is added as a player automatically and **always plays**. Their nickname defaults to their email's local part (editable in the lobby).
- Host lands on `/play/[code]` with a copyable link and the code.

## Lobby settings (host only; everyone else sees them read-only)

| Setting | Rule |
|---|---|
| Topic | Dropdown of topics the host can see that have ≥ 1 usable published question. Changing topic re-ticks all its sets |
| Sets | Checkboxes: general sets in the topic + the host's own sets in it, each with its published count. Default all ticked. ≥ 1 must be ticked |
| Questions | 1 … pool size (pool = published questions in ticked sets). Default `min(10, pool)`. Auto-clamped if the pool shrinks |
| Time each | 5–120 s, default 20. Applies to every question in this game |

- Settings are saved as they change and broadcast to the lobby ("Chemistry · 10 questions · 20 s each").
- Players see the live player list with avatars (Presence: ● online / ○ offline) and "Waiting for host…". They can **Leave** (deletes their row).
- Every player can change their **avatar and nickname** in the lobby (same uniqueness rule). Both are fixed once the game starts. Late joiners pick theirs at the join step.
- **Going offline doesn't remove anyone.** The host can **Remove** a player in the lobby only.
- **Start** is enabled when ≥ 1 set is ticked and the pool ≥ 1.

## Joining

1. Open `/play/[code]` (or enter the code on `/`).
2. No session → anonymous sign-in (CAPTCHA in production). Signed-in users play with their account.
3. Build an **avatar** (pre-filled from last time, or random; see [05](05-ui-style-and-avatars.md#picking)) and pick a nickname: 1–20 chars, trimmed, unique in the game (case-insensitive) → "That name's taken." The nickname is pre-filled from last time.
4. Server validates the avatar code, inserts `game_players` (with `avatar`), and returns the current state.

Rules:
- **Joining is open until the last question's reveal begins.** After that → "This game is finishing. Wait for the next round."
- **Late joiners** start at 0 points. `joined_at_index` = the current question index if they join during `question` (they may answer it if time remains), the next index if they join during `reveal`, or 0 if they join in `lobby` or `starting`.
- A browser with an existing player row (same `auth.uid()`) skips the nickname step and resumes with its score. Works in any status, including `finished`.
- Max **50 players** per game. Unknown code → "Game not found."

## Phases and timing

All times are server time.

| Phase | Length | Ends when |
|---|---|---|
| `starting` | 3 s | deadline |
| `question` | `time_per_question_sec` | deadline **or** every current player has answered |
| `reveal` | **8 s** if the question has an explanation, else **5 s** | deadline |
| `finished` | — | terminal |

### Start

Host presses Start → in one atomic step the server:
1. Re-validates the settings. If the pool is now empty (sets deleted or unpublished) → "No playable questions in the selected sets." The game stays in the lobby.
2. **Randomly picks `question_count` questions** from the pool, shuffles their order, and snapshots them into `game_questions`.
3. Sets `status = starting`, `started_at`, `phase_started_at = now()`, `phase_deadline = now() + 3 s`.

The lobby warns before Start if the ticked sets contain drafts: "2 drafts won't be included."

### Advancing (core mechanism)

`POST /api/games/[code]/advance`, callable by any player in the game when their countdown hits 0.

A **guarded, atomic transition** changes state only if the game is still in the phase the caller saw **and** its end time has passed:
`UPDATE games SET … WHERE id = $1 AND status = $seen_status AND current_index IS NOT DISTINCT FROM $seen_index AND phase_deadline + $grace <= now()`. Zero rows → no-op (`advanced: false`); the client then fetches the snapshot. This is early-call-safe and idempotent.

`$grace` = **500 ms for `question → reveal`** (so answers sent just before 0 still land inside the answer grace) and 0 for every other transition. The early-end transition (everyone answered) skips the deadline check.

Transitions: `starting → question(0)`; `question(i) → reveal(i)`; `reveal(i) → question(i+1)`, or `→ finished` after the last question. Each sets `phase_started_at`, `phase_deadline`, and `last_activity_at`, then broadcasts `state`.

**Early end:** after an accepted answer, if every `game_players` row in the game has answered the current question, the server makes the same guarded transition to `reveal` immediately. "Every player" means rows present at that moment, online or not, late joiners included. A friend who silently left costs the rest of that timer.

**Host controls:** Start; **End game** in any phase → `finished` (answers already given count). No pause, skip, or mid-game removal.

**Abandonment:** a started game with no transition for 60 min → treated as `finished` on next access (lazy check).

## Answering

`POST /api/games/[code]/answer` `{ question_index, choice_index }`. The server checks:
1. Caller is a player in this game, and `question_index ≥ joined_at_index`.
2. `status = question` and `question_index = current_index`.
3. `now() <= phase_deadline + 500 ms` (network grace).
4. No existing answer. A duplicate (e.g. a retry after a network blip) returns the locked answer as success, not an error.

It then computes with server time:
- `response_ms = now() − phase_started_at`, clamped to `[0, time_per_question_sec × 1000]` (a late joiner during a question is measured from the phase start like everyone else)
- `is_correct`, and `points = is_correct ? round(1000 × (1 − response_ms / (time_per_question_sec × 1000) / 2)) : 0` → **500–1000** if correct
- Insert `answers`; atomically add to `score`, and if correct to `correct_count` and `total_response_ms`.

The response says only **"answer locked in"**. Correctness is revealed to everyone together. Answers are final. No answer = 0 points.

Ceiling: response time is measured at the server, so a slow connection loses a little speed bonus. Accepted.

## What players receive, per phase

| Phase | Data |
|---|---|
| lobby | players (nickname, avatar, online), host flag, settings (topic name + icon, set names + counts, N, time) |
| starting | question_count, time each, deadline |
| question | index, text, 4 options, deadline, answered count/total + who answered, standings as of the last reveal, own locked answer |
| reveal | correct_index, explanation, pick count per option, own result (correct?, points), updated standings with rank change |
| finished | final standings, and the next game's code once the host plays again. The review has its own request |

**Never sent before reveal:** `correct_index`, anyone's correctness or points for the current question, future questions.

Standings update **at each reveal, not on every answer**: instant score updates would show who answered correctly before the reveal.

## Rankings

Sort: `score` desc → `total_response_ms` asc → `joined_at` asc. Players tied on score and time share a rank.

- Every player row everywhere (lobby, who-answered, standings, podium, final table, review) shows the player's **avatar** next to the nickname.
- **Live standings** (question + reveal phases): rank, avatar, nickname, score, rank change (▲/▼/–), own row highlighted; late joiners appear when they join. On mobile: own rank + top 3, expandable.
- **Final ranking:** podium (top 3) + full table: rank, nickname, score, correct (`x / questions answerable`), average response time on correct answers. Host: **Play again**, **Back to dashboard**.
- **Play again:** new game with a new code and the same settings, host in its lobby. Players on the old final screen see **Join next game** (normal join flow, nickname pre-filled). Its code comes from the snapshot ([details](features/22-final-ranking.md#join-next-game)).

## Review (after the final ranking)

`/play/[code]` in `finished` shows two tabs: **Ranking** and **Review**. Both are available to anyone with a player row in the game, forever.

```
Review · Chemistry · 10 questions                       You: 7/10
 3. ✗ Which gas is produced at the anode?   You: H₂   Answer: O₂   (2 of 4 right)
    "Oxidation occurs at the anode, releasing oxygen."
 4. — joined later
```

Per question in play order: text, 4 options with the correct one marked, explanation, **your answer** (✓/✗, "no answer", or "joined later"), and **group result** ("2 of 4 right": correct answers ÷ players who could answer it). Filter: **Only my mistakes**.

No new leak: every answer was already shown at its reveal.

## Realtime

- Channel `game:{code}` (Broadcast + Presence).
- **Presence:** each client tracks its player id.
- **Broadcast** (server, after successful writes). Messages only signal, because anyone with the code can also send on the channel. The game itself always comes from the snapshot:
  - `state`: after phase transitions, joins/leaves, settings changes, and Play again. Empty payload; clients fetch the snapshot.
  - `answered`: `{ question_index, player_id }`. Clients mark that player without a fetch.
- **Snapshot:** `GET /api/games/[code]/state` returns the caller-specific sanitized snapshot. Called on load, on reconnect, when the tab becomes visible again, and on every `state` message.
- **Fallback:** while the realtime connection is down, the client fetches the snapshot every 2 s.

### Countdown sync

`offset = server_now − Date.now()` at the middle of the request, kept from the fastest request ([details](features/15-realtime.md#countdown-sync)). The client renders `deadline − (Date.now() + offset)` and recomputes when the tab becomes visible. It calls `advance` at 0 (**at +600 ms during a question**, to clear the grace). Then it refetches, and retries every 2 s while nothing has changed.

## Input and accessibility

- Keys **1–4** answer (A–D). Buttons are large on mobile.
- Correct/wrong are shown with icons and text, not color alone.

## Edge cases

| Case | Behaviour |
|---|---|
| Refresh mid-question | Snapshot restores remaining time, score, locked answer |
| Answer after deadline + grace | "Time's up", 0 points |
| Host disconnects | Game continues (any client advances); host can rejoin |
| Everyone disconnects | Game freezes; resumes on return or is abandoned after 60 min |
| Concurrent advance calls | Exactly one transition |
| Set edited/deleted/unpublished during a game | No effect (snapshot) |
| Set deleted while in lobby | Removed from the settings; pool recalculated; N clamped |
| Late join during last question's question phase | Allowed; can answer it |
| Join during last question's reveal or later | Refused with "finishing" message |
| Pool has 1 question | Works end to end |
| Host ends game mid-question | Given answers count; final ranking + review |

## Acceptance checks

- [x] 3 browsers see the same question and countdowns within ~0.5 s.
- [x] No network response or realtime message contains `correct_index` before the reveal (DevTools check).
- [x] Early `advance` does nothing; 10 concurrent calls after the deadline → exactly one transition.
- [x] All current players answering → immediate reveal.
- [x] Correct at 0 s ≈ 1000, at deadline 500, wrong 0.
- [x] Two games from the same settings pick different random questions.
- [x] A friend joining at question 4 of 10 appears in standings with 0, can answer from question 4, and their review shows "joined later" for 1–3.
- [x] Join during the last reveal is refused.
- [x] Review shows each player's own answers and the group results; "Only my mistakes" filters correctly.
- [x] Results and review are still viewable at `/play/[code]` days later. Codes never repeat.

## Left to the builder

Visual design, animations, sound, broadcast sending method, RPC vs transaction for atomic steps, random sampling method, mobile layout.
