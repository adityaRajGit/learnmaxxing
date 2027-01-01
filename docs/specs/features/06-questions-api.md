# Story #6 — Questions API

Part of [question management → Set editor](../02-question-management.md#set-editor-setsid) · Issue [#6](https://github.com/adityaRajGit/learnmaxxing/issues/6) · [Plan](../../plans/features/06-questions-api.md)

## Intent

The server decides what a valid question is. The browser form uses the same rules, but only for fast feedback.

## Endpoints

Access is the same as for the set itself (#4): the owner, or an admin for general sets. Anyone else gets 404. Guests get 401.

| Method and path | Body | Success |
|---|---|---|
| `GET /api/sets/:id/questions` | none | 200 `{ questions }` in order |
| `POST /api/sets/:id/questions` | question | 201 `{ question }`, **published**, added last |
| `PATCH /api/questions/:id` | question | 200 `{ question }`, status and position unchanged |
| `DELETE /api/questions/:id` | none | 204 |
| `POST /api/sets/:id/questions/order` | `ids`: every question id, in the new order | 204 |
| `POST /api/sets/:id/questions/status` | `status`, `ids`: a list or `"all"` | 200 `{ updated }`, the number changed |

A question body is `{ text, options, correctIndex, explanation? }`. Edits send the whole question, so half-edited combinations can't be saved.

## Question rules

One validator, `checkQuestion`, used by the API, the form (#8) and the CSV import (#9).

| Field | Rule |
|---|---|
| `text` | 1–500 characters |
| `options` | exactly 4, each 1–200 characters, no duplicates (ignoring case and outer spaces) |
| `correctIndex` | whole number 0–3 |
| `explanation` | optional, up to 1000 characters; blank is saved as none |

Text is trimmed before it is checked and saved. An invalid question returns 400 with the first problem's message and its `field`: `text`, `options.0` … `options.3`, `correctIndex` or `explanation`.

## Consistency

- Reordering and changing the status of many questions each happen in one database step.
- If the list changed in another tab since it was loaded, reordering answers 409 "The questions changed. Reload and try again." and changes nothing.
- A status change ignores ids that were deleted or belong to another set.

## Acceptance checks

- Three options, duplicate options and a correct index of 4 are rejected by both the API and the database.
- New questions are published; editing keeps the status.
- A non-owner can't list a general set's questions, through the API or with the public key.

## Out of scope

The editor screen (#8), and creating drafts (the AI import, #31).
