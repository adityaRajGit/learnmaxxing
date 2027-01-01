# Story #28 — Plan

[Spec](../../specs/features/28-import-limits.md). Builds on #27.

- [x] **Database.** Migration `20270102000002_import_limits.sql`: `start_import`, `claim_import`, `fail_import` and `expire_imports`. pgTAP tests, including both limits, refunds and yesterday's imports.
- [x] **Server.** `lib/import/runs.ts`: imports left, claiming, failing, and cleaning up when a status is read.
- [x] **Playwright.** `e2e/import-limits.spec.ts`: 5 claims at once, and a stuck run whose file and set go.
- [x] **Verify.** Unit, database, end-to-end, lint, types and build.

Apply the new migration without losing local data: `npx supabase migration up`.
