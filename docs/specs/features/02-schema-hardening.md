# Story #2 — Schema hardening

Part of [data model & security](../01-data-model-and-security.md) · Issue [#2](https://github.com/adityaRajGit/learnmaxxing/issues/2) · [Plan](../../plans/features/02-schema-hardening.md)

## Intent

Close small gaps in the database rules while the migrations are still local. Once they are pushed to a hosted database, every fix needs a new migration.

## Requirements

| # | Rule | Why |
|---|---|---|
| 1 | "Blank" and "trimmed" mean any whitespace (`\s`: spaces, tabs, newlines) | A topic named with a single tab passes today |
| 2 | The private-topic name check runs on insert and when `name` or `owner_id` changes | Today, if an admin later adds general "Chemistry", a user who already has a private "Chemistry" can't even change its icon |
| 3 | Our functions have a fixed `search_path` | Without it, a caller could make a function look up a different table with the same name |
| 4 | Every foreign key column is covered by an index | Deletes and lookups otherwise scan the whole table |
| 5 | Policies use `(select auth.uid())` and `(select public.is_host())` | Postgres then runs the function once per query, not once per row |
| 6 | `anon` and `authenticated` have no privileges on `games`, `game_questions`, `game_players`, `answers` | A second lock: today only "no policy exists" protects the answers |

Padding in set names and question text stays allowed, and still counts towards the length limit.

## Behaviour change

A browser query on a game table now fails with "permission denied" (`42501`) instead of returning zero rows.

## Acceptance checks

- `npm run db:reset` and `npm run test:db` pass, with at least one test per rule above.
- The index and policy tests read the Postgres catalog, so a future table or policy that breaks rule 4 or 5 also fails.

## Out of scope

New tables or columns, and any change to who can see what.
