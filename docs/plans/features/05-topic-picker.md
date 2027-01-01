# Story #5 — Plan

[Spec](../../specs/features/05-topic-picker.md). Builds on #3 (header) and #4 (API).

- [x] **Icon list.** `lib/content/icons.ts` holds ids and labels with no React, so the API can check against it. `components/topic/TopicIcon.tsx` maps each id to its Phosphor icon.
- [x] **API.** `cleanIcon` accepts listed ids only. `listTopics` returns the topics the caller can see.
- [x] **Browser calls.** `lib/api/client.ts`: one helper that returns data or the API's error message.
- [x] **Picker.** `components/topic/TopicPicker.tsx` with component tests: groups, add and select, clash message, admin checkbox, Enter key.
- [x] **Form.** `/sets/new` page and form.
- [x] **Playwright.** `e2e/topic-picker.spec.ts`: add a topic mid-form, clash message, admin general set, signed-out redirect, 360 px phone.
- [x] **Verify.** Unit, database, end-to-end, lint, types, build, and a look at the page on desktop and phone.
