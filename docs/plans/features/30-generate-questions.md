# Stories #30 and #31 — Plan

[Spec](../../specs/features/30-generate-questions.md). Builds on #28 and #29.

- [x] **Ask.** `lib/import/claude.ts`: prompt, request, and what each answer or error means. Unit tests with a fake API.
- [x] **Check.** `lib/import/check-questions.ts`: rules, duplicates and the new order of options. Unit tests.
- [x] **Save.** Migration `20270102000003_save_import.sql`: `save_import`, and the day's limit counts every answered run. pgTAP tests.
- [x] **Run.** `lib/import/generate.ts` and `POST /api/documents/[id]/generate`.
- [x] **Playwright.** `e2e/generate.spec.ts`: PDF, DOCX and TXT, every kind of failure, and who can start a run.
- [x] **Verify.** Unit, database, end-to-end, lint, types and build.

Apply the new migration without losing local data: `npx supabase migration up`.

## The fake Claude

Playwright starts `e2e/fake-claude.mjs` and points the app at it with `ANTHROPIC_BASE_URL`, so tests are free. They stop if the app on port 3000 doesn't use it, for example because you started it yourself with your own key.

To try the real Claude, put `ANTHROPIC_API_KEY` in `.env.local` (#26). How good its questions are still has to be judged by reading some.
