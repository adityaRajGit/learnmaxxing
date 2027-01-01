# Story #32 — Import screen and recent imports

Part of [AI question generation → User flow](../04-ai-question-generation.md#user-flow) · Issue [#32](https://github.com/adityaRajGit/learnmaxxing/issues/32) · [Plan](../../plans/features/32-import-screen.md)

## Intent

A host gets from a document to drafts they can review, and always knows what an import did and whether it cost them one.

## Import document (`/sets/import/document`)

- Opened from the dashboard, next to Import CSV.
- Shows "AI imports left: 2 of 3". Admins have no limit, so they don't see it. At 0 the form is off, with links to typing questions and to the CSV import.
- File, topic (or a new one), set name (starts as the file's name), 5 to 30 questions, difficulty, and optional instructions. Admins can make a general set in a general topic.
- Wrong types and sizes are refused before uploading. Slides get "Save your slides as PDF first."
- It says that the file goes to an AI service and that our copy is deleted.

**Generate questions** → "Uploading…" → "Generating questions…" → either a link to the drafts, or what went wrong. After a failure the form is still filled in, so the host can change something and try again. Once it is generating, the host can leave the page.

## Dashboard

**Recent imports** lists the last 5, newest first: file, date, set, and what happened. A failed one ends with "Import refunded.", "Counted as an import." or "No import used." A running one updates by itself.

## Set editor

While questions are being generated, the editor says so, and the drafts appear in it by themselves. What the host is typing stays. If the import fails and the set is gone, it says that too. The link from an import opens **Drafts to review**.

## Details

- A status is asked for every 2 seconds, only while something is generating.
- Changes are announced to screen readers, and the finished screen takes the focus.

## Out of scope

Cancelling an import, and running one again on the same file.
