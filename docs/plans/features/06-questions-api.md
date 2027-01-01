# Story #6 — Plan

[Spec](../../specs/features/06-questions-api.md). Builds on #4.

- [x] **Validator.** `lib/content/question-rules.ts`, no server code, with unit tests for every rule.
- [x] **Database functions.** Migration `20270101000002_question_functions.sql`: `reorder_questions` and `set_questions_status`. They run with the caller's rights, so Row Level Security still applies. pgTAP tests, including another host trying.
- [x] **Logic.** `lib/content/questions.ts`, reusing `findEditableSet` from #4 for every access check.
- [x] **Routes.** Four route files behind `hostRoute`.
- [x] **API tests.** `e2e/questions-api.spec.ts` as owner, other host, admin and guest.
- [x] **Verify.** Unit, database, end-to-end, lint, types, build.

Apply the new migration without losing local data: `npx supabase migration up`.
