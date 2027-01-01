# Story #2 — Plan

[Spec](../../specs/features/02-schema-hardening.md). Edit the two existing migrations in place: they have never been pushed.

- [x] **Tests first.** Add a failing test for each rule in `supabase/tests/schema.test.sql` (rules 1–4) and `supabase/tests/rls.test.sql` (rules 5–6).
- [x] **Whitespace.** In `20261214000001_schema.sql`, replace `btrim` checks with `\s` patterns on topic names, set names, question text, options and nicknames.
- [x] **Trigger.** `before insert or update of name, owner_id` on `topics_private_name_check`.
- [x] **Functions.** Add `set search_path = ''`.
- [x] **Indexes.** Add one for each foreign key that no primary key, unique constraint or existing index already covers.
- [x] **Policies.** In `20261214000002_rls.sql`, wrap the function calls in `(select …)`.
- [x] **Grants.** `revoke all` on the four game tables.
- [x] **Verify.** `npm run db:reset`, `npm run test:db`, then the end-to-end tests, because they use the same database.
- [x] Tick the item in `docs/plans/00-prerequisites.md`.
