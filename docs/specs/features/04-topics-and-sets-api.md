# Story #4 — Topics and question sets API

Part of [question management](../02-question-management.md#topics) · Issue [#4](https://github.com/adityaRajGit/learnmaxxing/issues/4) · [Plan](../../plans/features/04-topics-and-sets-api.md)

## Intent

Hosts manage their own private topics and sets. Admins also manage the general ones. The server decides who may do what.

## Endpoints

All take and return JSON.

| Method and path | Body | Success |
|---|---|---|
| `POST /api/topics` | `name`, `icon?`, `general?` | 201 `{ topic }` |
| `PATCH /api/topics/:id` | `name?`, `icon?` | 200 `{ topic }` |
| `DELETE /api/topics/:id` | none | 204 |
| `POST /api/sets` | `topicId`, `name`, `general?` | 201 `{ set }` with `origin: "manual"` |
| `PATCH /api/sets/:id` | `name?`, `topicId?` (move) | 200 `{ set }` |
| `DELETE /api/sets/:id` | none | 204 |

`topic` is `{ id, name, icon, general }`. `set` is `{ id, name, topicId, general, origin }`.

## Errors

Every error is `{ "error": "message for the user", "field"?: "name" }`. `field` lets a form show the message next to the right input.

| Status | When |
|---|---|
| 400 | Invalid name, icon or body; nothing to change; a general set under a private topic |
| 401 | Not signed in, or a guest (anonymous) session |
| 403 | A non-admin asks for `general: true`, or edits a general topic they can see |
| 404 | Not found, or belongs to another host. The two look the same, so ids can't be probed. General sets also return 404 to non-admins |
| 409 | "Chemistry already exists — pick it from the list.", "You already have a topic called Poetry.", "Users have sets in this topic" |

## Rules

1. Names are trimmed by the server: topics 1–60 characters, sets 1–100.
2. The clash message uses the general topic's own spelling: typing "chemistry" answers "Chemistry already exists…".
3. Deleting a topic deletes the sets and questions in it. A general topic is refused while another user has a private set in it. General sets belong to all admins, so they don't block it. The check and the delete happen in one database step, so a set added at that moment can't be lost.
4. A private set can move to any topic its owner can see. A general set can only move to a general topic.

## Security

- Private content is read and written with the **caller's own session**, so Row Level Security is a second lock behind the API check.
- The service-role client is used only for general content, and only after the admin check.

## Acceptance checks

- A non-admin can't create or edit general topics or sets through the API or anon-key queries.
- Host A can't read or change Host B's topics or sets.
- A guest session gets 401 from every route.

## Out of scope

Screens (#5, #7, #8), questions (#6), and turning a private set into a general one.
