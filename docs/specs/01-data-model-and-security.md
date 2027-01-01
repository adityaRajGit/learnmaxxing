# 01 — Data model & security

Status: **approved** · 2026-12-14 · rev 2 · Part of [overview](00-overview.md)

## Principles

1. **Postgres is the source of truth** for game state, scores, and timing. Realtime messages only notify; clients never compute scores.
2. **Correct answers never reach a browser before the reveal.** Only the owner of a set (or the admin, for general sets) reads its questions directly. Everyone else gets sanitized data from API routes.
3. **Server clock decides time.** All deadlines and response times use database time.
4. **Game writes go through Next.js API routes** (or Postgres functions they call) using the service-role key server-side.

## Roles and auth

- **Admin:** signed-in user whose email (lowercased) is in server env `ADMIN_EMAILS` (comma-separated). Checked server-side only. Admin-only writes (general topics/sets) go through API routes.
- **Host:** any signed-in, **non-anonymous** user (Supabase JWT claim `is_anonymous = false`). Open sign-up.
  - Sign-in: email with **magic link + 6-digit OTP code** (Supabase supports both in one email). The code covers links opened in another browser, e.g. a phone mail app.
  - Sign-out is available everywhere when signed in.
  - **Custom SMTP** must be configured before public launch (Supabase's built-in sender is rate-limited, for testing only).
- **Player (guest):** Supabase **anonymous sign-in** on first visit to `/play/[code]`. The session persists in the browser: refresh/reconnect keeps the same `auth.uid()`.
  - Two friends on **one browser** share one session → only one can play. The join screen notes: "Sharing a device? Use a private window."
  - A signed-in host who opens a friend's game plays with their host account.
- **Avatar and last nickname** live in Supabase `user_metadata` (`avatar`, `last_nickname`) for both guests and signed-in users, and pre-fill the next join (spec 05).
- **CAPTCHA** (Cloudflare Turnstile via Supabase Auth) on email sign-up/sign-in and anonymous sign-in before public deploy (skip in local dev).
- Every host page and host API route checks server-side: signed in, not anonymous. An anonymous session can never create topics, sets, games, or imports.

## Tables

All tables have `id uuid primary key default gen_random_uuid()` and `created_at timestamptz default now()` unless stated.

### `topics`
| Column | Type | Notes |
|---|---|---|
| name | text | 1–60 chars, trimmed |
| owner_id | uuid → auth.users | **null = general** (admin-created) |
| icon | text | id from the preset subject icon list (spec 05); default `book` |

Uniqueness (case-insensitive): general names unique among general topics; private names unique per owner. A user can't create a private topic whose name matches a general topic ("Chemistry already exists — pick it from the list").

### `question_sets`
| Column | Type | Notes |
|---|---|---|
| topic_id | uuid → topics | on delete cascade |
| owner_id | uuid → auth.users | creator. Nullable: general sets keep existing if the admin account is deleted (admin rights come from `ADMIN_EMAILS`, not ownership) |
| name | text | 1–100 chars |
| is_general | boolean | true only if created by an admin **and** the topic is general |
| origin | text | `manual` \| `csv` \| `ai` |
| updated_at | timestamptz | |

### `questions`
| Column | Type | Notes |
|---|---|---|
| set_id | uuid → question_sets | on delete cascade |
| position | int | order within set |
| text | text | 1–500 chars |
| options | text[] | **exactly 4**, each 1–200 chars, unique within question (case-insensitive, trimmed) |
| correct_index | smallint | 0–3 |
| explanation | text | optional, ≤ 1000 chars; shown at reveal and in review |
| source_quote | text | optional; AI questions; shown in set editor only |
| status | text | `draft` \| `published` |
| updated_at | timestamptz | |

No per-question time: time is a game setting. `CHECK` constraints enforce option count and correct_index range.

### `documents` (AI import runs; see spec 04)

One row per import run. **These rows are the quota ledger: users can never delete them**, and they outlive their set. Otherwise deleting a set would hand the import back.

| Column | Type | Notes |
|---|---|---|
| owner_id | uuid → auth.users | on delete cascade (account deleted → ledger gone with it) |
| set_id | uuid → question_sets | the new set this run fills; **nullable, on delete set null** |
| storage_path | text | nullable; cleared when the file is deleted after processing |
| filename, mime_type | text | |
| status | text | `uploaded` \| `generating` \| `done` \| `failed` |
| error | text | user-facing message when failed |
| settings | jsonb | count, difficulty, instructions |
| quota_counted_at | timestamptz | set when the run reaches the Claude call; non-null rows count toward limits; cleared on refund |
| generating_started_at | timestamptz | for stuck-run detection |
| input_tokens, output_tokens | int | from API usage |
| generated_count | int | valid questions saved |

### `games`
| Column | Type | Notes |
|---|---|---|
| code | text | 6 chars, alphabet without 0/O/1/I/L; **unique forever** (never reused) |
| host_id | uuid → auth.users | |
| topic_id | uuid → topics | on delete set null |
| set_ids | uuid[] | sets ticked in the lobby |
| question_count | int | chosen N |
| time_per_question_sec | smallint | 5–120, default 20 |
| status | text | `lobby` \| `starting` \| `question` \| `reveal` \| `finished` |
| current_index | int | 0-based; null in lobby |
| phase_started_at, phase_deadline | timestamptz | server time; deadline null in lobby/finished |
| started_at, finished_at, last_activity_at | timestamptz | |

### `game_questions` (snapshot at Start)
| Column | Type | Notes |
|---|---|---|
| game_id | uuid → games | on delete cascade |
| index | int | 0-based play order |
| text, options, correct_index, explanation | | copied |
| source_question_id | uuid | nullable reference |

### `game_players`
| Column | Type | Notes |
|---|---|---|
| game_id | uuid → games | on delete cascade |
| user_id | uuid → auth.users | anonymous or signed-in |
| nickname | text | 1–20 chars, trimmed |
| avatar | text | code `"{colour}-{face}-{hat}"`, each 0–7 (spec 05); snapshot at join, editable in the lobby only |
| joined_at_index | int | first question index they could answer (0 if joined before the first question) |
| score, correct_count, total_response_ms | int | default 0; `total_response_ms` sums correct answers only (tiebreaker) |
| joined_at | timestamptz | |

Unique: `(game_id, user_id)`, `(game_id, lower(nickname))`.

### `answers`
| Column | Type | Notes |
|---|---|---|
| game_id, player_id | uuid | |
| question_index | int | |
| choice_index | smallint | 0–3 |
| is_correct | boolean | |
| response_ms, points | int | server-measured / computed |
| answered_at | timestamptz | server time |

Unique: `(player_id, question_index)` (one answer per question).

## Account deletion and foreign keys

There is no deletion UI. The admin deletes an account in the Supabase dashboard on request. Foreign keys to `auth.users`:

| Column | On delete | Effect |
|---|---|---|
| `topics.owner_id` (private topics) | cascade | user's private topics go |
| `question_sets.owner_id` | private sets: cascade (via app/trigger); **general sets: set null** | private content goes; general content survives |
| `documents.owner_id` | cascade | |
| `games.host_id` | set null | games, rankings, and reviews survive for the other players |
| `game_players.user_id` | set null | nickname, score, and answers stay, so others' rankings and reviews stay intact |

**Anonymous users:** each guest device adds one `auth.users` row. MVP has no cleanup job (ceiling: rows grow slowly and Supabase Free's 500 MB database holds a very large number of games). Upgrade path: periodically delete anonymous users with no game in 90 days. `set null` above keeps their results.

## Visibility rules

| Who | Topics | Sets | Questions (with answers) |
|---|---|---|---|
| Admin | all general + own | all general + own | general sets + own sets |
| Host (user) | general + own private | general sets: **name + published count only**; own sets: full | **own sets only** |
| Player (guest) | none | none | none (only sanitized game data via API) |

## Row Level Security

RLS on for every table.

| Table | Policy |
|---|---|
| topics | select: `owner_id is null` or `owner_id = auth.uid()` (non-anonymous only). insert/update/delete: own private topics only. General topics: API + admin check |
| question_sets | select own sets fully. General set metadata (name, count) served via API or a view that excludes questions. Writes: own sets; general sets via API + admin check |
| questions | select/insert/update/delete only for the owner of the set. **No policy grants access to general sets' questions to non-owners.** Admin edits general questions via API |
| documents | select own; writes via API |
| games, game_questions, game_players, answers | **deny-all to clients**; all reads and writes through API routes (service role) |

## Storage

- Private bucket `documents`, path `{owner_id}/{document_id}/{filename}`. Owner may upload to their own folder; no public access.
- The browser uploads **directly to Storage** (Vercel API routes cap request bodies at a few MB). The server downloads the file to process it.
- Files are **deleted right after processing** (success or failure); `documents.storage_path` is set to null.

## Secrets

| Secret | Where |
|---|---|
| `SUPABASE_SERVICE_ROLE_KEY`, `ANTHROPIC_API_KEY`, `ADMIN_EMAILS` | server only (Vercel env), never `NEXT_PUBLIC_` |
| `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` | client (public by design) |

## Realtime channel access

One Broadcast channel per game: `game:{code}`. **Ceiling:** anyone who knows the code can read it and send fake messages on it. Accepted because messages only signal a change: clients fetch the game from the API, so a fake message can't change a question, score or phase. Upgrade path: Realtime private channels with RLS on `realtime.messages`.

## Left to the builder

Migration tooling (Supabase CLI recommended), indexes beyond unique constraints, RPC vs API-route transactions for atomic operations (must be atomic either way), how general-set metadata is exposed (view vs API).
