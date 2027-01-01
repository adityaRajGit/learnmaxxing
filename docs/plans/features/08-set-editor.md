# Story #8 — Plan

[Spec](../../specs/features/08-set-editor.md). Builds on #5 (topic picker), #6 (questions API) and #7 (dashboard).

- [x] **Page.** `app/sets/[id]/page.tsx` loads the set through `findEditableSet`, so the page and the API share one access rule. A 404 from it becomes the 404 page.
- [x] **Form.** `QuestionForm.tsx` with component tests: field errors, correct answer, server error.
- [x] **List.** `SetEditor.tsx` and `QuestionItem.tsx`. Changes go to the server one at a time, in the order they were made, so quick taps on Move up can't overtake each other.
- [x] **Details.** `SetDetails.tsx`: rename, move, delete.
- [x] **Links.** The dashboard and New set form open the editor.
- [x] **Playwright.** `e2e/set-editor.spec.ts`: the whole flow on a 360 px phone, draft review, set details, 404s, failure recovery, admin on a general set.
- [x] **Verify.** Unit, database, end-to-end, lint, types, build, and a look at the page on desktop and phone.
