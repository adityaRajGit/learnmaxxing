# Story #4 — Plan

[Spec](../../specs/features/04-topics-and-sets-api.md). Builds on #2.

- [x] **Name rules.** `lib/content/names.ts` with unit tests.
- [x] **Route wrapper.** `lib/api/host-route.ts`: checks the host, parses the JSON body, and turns an `ApiError` into a JSON response. Every host API route goes through it, so no route can forget the check.
- [x] **Safe delete.** Migration `20270101000001_delete_general_topic.sql`: a function that locks the topic, checks for other users' sets, then deletes. Only the service role may run it. pgTAP test.
- [x] **Topics.** `lib/content/topics.ts` and its two route files.
- [x] **Sets.** `lib/content/sets.ts` and its two route files.
- [x] **API tests.** `e2e/content-api.spec.ts` against the real app and database, as host A, host B, admin, guest and signed-out visitor.
- [x] **Verify.** Unit, database, end-to-end, lint, types, build.

Apply the new migration without losing local data: `npx supabase migration up`.
