# Story #27 — Import runs and private uploads

Part of [AI question generation → Pipeline](../04-ai-question-generation.md#pipeline-server-side) · Issue [#27](https://github.com/adityaRajGit/learnmaxxing/issues/27) · [Plan](../../plans/features/27-import-runs.md)

## Intent

A host's document gets to the server safely. The file goes straight from the browser to Supabase Storage, because Vercel limits the size of requests.

## Flow

1. `POST /api/documents` with the file's name and size, the topic, the set name and the settings. It makes the set (`origin = ai`) and the run together, and returns the run's id and the path to upload to. A new topic is made by the topic picker before this, as in the CSV import.
2. The browser uploads the file to that path.
3. `GET /api/documents/[id]` returns the run's status to its uploader. Anyone else gets a 404.

## Files

- The bucket `documents` is private. A host can upload only to the path of a run of their own that is still waiting for its file, and only once. Nobody but the server can read, replace or delete files.
- The path is `{owner_id}/{run_id}/document.{type}`. Storage refuses many characters in names, for example "ü", so the real name is kept in the run instead.
- PDFs can be up to **23 MB**, and DOCX and TXT up to 32 MB. A PDF is sent to Claude as base64, which makes it a third bigger, and a request can't be over 32 MB.

## Limits

- 5 to 30 questions (10 by default), easy, medium or hard (medium by default), and instructions up to 300 characters.
- At most 5 unfinished runs per host, because each can hold a file.

## Acceptance checks

- Host A can't upload to, start or read Host B's run.
- Guests can't import.
- No file is publicly readable.

## Out of scope

Quota (#28), reading the file (#29), and the screen (#32).
