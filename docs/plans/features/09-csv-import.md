# Story #9 — Plan

[Spec](../../specs/features/09-csv-import.md). Builds on #5 (topic picker), #6 (question rules), #7 (dashboard) and #8 (editor).

- [x] **Parser.** Add `papaparse` (suggested by spec 02, MIT, no dependencies). `lib/content/csv.ts` turns text into questions or a list of problems, with unit tests. The downloadable template is tested too.
- [x] **Database.** Migration `20270101000003_import_csv_set.sql`: one function inserts the set and its questions with the caller's rights. pgTAP tests, including that a bad question leaves no set.
- [x] **API.** `POST /api/csv/preview` and `POST /api/csv/import`. `ApiError` gains a list of details for the row problems.
- [x] **Screen.** `/sets/import` and the dashboard link.
- [x] **Playwright.** `e2e/csv-import.spec.ts`: the whole flow, the 30-row file with a bad row, template download, admin general set, guests, 360 px phone.
- [x] **Verify.** Unit, database, end-to-end, lint, types, build, and a look at the page.

Apply the new migration without losing local data: `npx supabase migration up`.
