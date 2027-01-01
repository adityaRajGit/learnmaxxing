# Story #29 — Plan

[Spec](../../specs/features/29-read-files.md). Builds on #27.

- [x] **Packages.** `mammoth` reads Word files, and `@anthropic-ai/sdk` is the official Claude client.
- [x] **Read.** `lib/import/read-file.ts`: content checks and text. Unit tests with real small files in `e2e/fixtures`.
- [x] **Count.** `lib/import/claude.ts`: the document as Claude takes it, and the size check. Unit tests with a fake API.
- [x] **Verify.** Unit, database, end-to-end, lint, types and build.

No browser test yet, because nothing on the site calls this until #30.
