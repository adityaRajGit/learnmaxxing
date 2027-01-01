# Story #27 — Plan

[Spec](../../specs/features/27-import-runs.md). Builds on #2 (schema) and #4 (sets).

- [x] **Rules.** `lib/import/rules.ts`: file types, sizes and settings, shared with the screen. Unit tests.
- [x] **Database.** Migration `20270102000001_import_runs.sql`: the bucket, one upload policy, and `create_import`. pgTAP tests.
- [x] **API.** `POST /api/documents` and `GET /api/documents/[id]`.
- [x] **Playwright.** `e2e/import-runs.spec.ts`: real uploads, another host, guests, wrong files, an admin's general set.
- [x] **Verify.** Unit, database, end-to-end, lint, types and build.

Also here: `lobby-screen` had a test that could fail on a busy machine, because the page sometimes refreshed just before a click. It no longer can.

Apply the new migration without losing local data: `npx supabase migration up`.
