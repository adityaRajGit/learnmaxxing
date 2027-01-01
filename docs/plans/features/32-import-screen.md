# Story #32 — Plan

[Spec](../../specs/features/32-import-screen.md). Builds on #30.

- [x] **Shared fields.** `components/topic/SetFields.tsx`: topic, set name and General, now used by New set and both imports.
- [x] **Following a run.** `components/import/useRun.ts` and `RunMessage.tsx`, used in all three places.
- [x] **Screens.** `app/sets/import/document`, `RecentImports` on the dashboard, and the set editor.
- [x] **Fix.** An admin's import into a general set looked as if its set was deleted, because the database hides general sets from browsers. Admins now read their runs through the server.
- [x] **Playwright.** `e2e/import-screen.spec.ts`: a Word file to published questions, failing and trying again, leaving the page, no imports left, an admin, and a phone.
- [x] **Verify.** Unit, database, end-to-end, lint, types and build.
