# Story #35 — Plan

[Spec](../../specs/features/35-launch-checks.md). Builds on everything before it.

- [x] **Accessibility.** `@axe-core/playwright` (only for tests) and `e2e/accessibility.spec.ts`. Tried on broken pages too, to see that it notices.
- [x] **Avatars.** Looked at all combinations.
- [x] **Privacy.** `app/privacy/page.tsx` now matches what is stored. The part about Cloudflare shows once the CAPTCHA is on (#34).
- [x] **Deleting an account.** `e2e/account-deletion.spec.ts`.
- [x] **Verify.** Unit, database, end-to-end, lint, types and build.
- [ ] **Owner.** The checks that need the live site, after #10, #26, #33 and #34.
