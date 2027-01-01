# 02 — Question management

Status: **approved** · 2026-12-14 · rev 2 · Part of [overview](00-overview.md) · Tables in [01](01-data-model-and-security.md)

## Intent

Let a student turn study material into playable question sets fast, organised by topic. Let the admin publish general sets everyone can play. Only published questions are playable.

## Dashboard (`/dashboard`)

```
AI imports left: 2 of 3                    [Import ▾ Document | CSV]  [+ New set]
Chemistry (general)        2 sets · 148 published         [Start game]
  ├ General Chemistry      (general, 120)
  └ Prof's Unit 3 notes    (yours, AI, 28 · 2 drafts)
Engineering Drawing (yours) 1 set · 16 published          [Start game]
  └ My formulas            (yours, CSV, 16)
Recent games:  K7Q2PX · Chemistry · 14 Dec · winner Riya  →
```

- Lists every topic the user can see that has at least one set they can see: general topics (with general sets and the user's own sets in them) and the user's private topics.
- Per set: name, general/yours badge, origin, published count, and draft count (own sets only).
- **Start game** on a topic → creates a lobby with that topic preselected and all its sets ticked (spec 03). Disabled if the topic has no published questions the user can use.
- **Recent games:** the last 20 games the signed-in user played in (hosted or joined): code, topic, date, winner. Links to `/play/[code]` (ranking + review).
- General sets are shown with name and count only. Users can't open them (no question list, no answers).

## Topics

- Created inline wherever a topic is chosen ("+ New topic"), with a name and an **icon** from the preset subject list (spec 05). A user creates **private** topics. An admin's dialog also has a **General (visible to everyone)** checkbox.
- Name rules in [01](01-data-model-and-security.md#topics). Picking a name that matches a general topic → "Chemistry already exists — pick it from the list."
- Rename/delete: own private topics (admin: general topics). Deleting a topic asks for confirmation and deletes its sets and questions **owned by the deleter**. A general topic can't be deleted while other users' sets are in it ("Users have sets in this topic"). Past game results survive (`games.topic_id` set null).

## Question sets

- Created three ways, each asking **topic + set name**:
  - **+ New set** (empty, then add questions by form), `origin = manual`
  - **Import CSV** (below), `origin = csv`
  - **Import document** (spec 04), `origin = ai`
- An admin may tick **General** when the topic is general. Otherwise the set is private.
- Set name: 1–100 chars. For imports it defaults to the file name without its extension (editable).
- Rename, delete (confirmation; cascades questions), and move to another topic the owner can see. A general set can only live under a general topic.
- Deleting an AI-made set does **not** give the import back: the import record stays (spec 01, `documents`).

## Set editor (`/sets/[id]`)

Owner only (admin for general sets). Others get 404.

1. **Questions list** in `position` order: text, 4 options with the correct one marked, status badge, explanation, and source quote (AI questions).
2. **Add / edit form.**
3. **Drafts to review** filter: draft questions only, with "Publish selected" / "Publish all".
4. Reorder (drag or up/down), delete with confirmation, toggle draft ↔ published.

### Add / edit form

| Field | Rule |
|---|---|
| Question text | required, 1–500 chars |
| Options A–D | all 4 required, 1–200 chars, no duplicates (case-insensitive, trimmed) |
| Correct answer | exactly one (radio) |
| Explanation | optional, ≤ 1000 chars |

- Form-created questions are `published`. Editing keeps status.
- Validation: browser (fast feedback) + server (authoritative) + DB `CHECK` (last line).

## CSV import

### Format

UTF-8, header row required, comma-separated, standard quoting.

```csv
question,option_a,option_b,option_c,option_d,correct,explanation
Capital of France?,Paris,Rome,Berlin,Madrid,A,Paris has been the capital since 987.
"2 + 2 = ?",3,4,5,22,B,
```

| Column | Required | Rule |
|---|---|---|
| question | yes | 1–500 chars |
| option_a … option_d | yes | 1–200 chars, unique within row |
| correct | yes | `A`–`D`, case-insensitive |
| explanation | no | ≤ 1000 chars |

Headers matched case-insensitively, any order. Unknown columns (including an old `time_sec`) are ignored.

### Behaviour

1. **Import ▾ CSV** → pick file (≤ 1 MB, ≤ 500 rows) → choose **topic** → enter **set name**.
2. Server parses and validates every row.
3. **All-or-nothing:** any invalid row → nothing imported, no set created; errors listed by row number (`Row 7: correct must be A–D (got "E")`).
4. All valid → preview (count + first 5 rows) → confirm → new set created, questions `published`.
5. Downloadable template CSV on the import panel.

## Acceptance checks

- [x] A question with 3 options, duplicate options, or correct index 4 is rejected by form, API, and DB.
- [x] A 30-row CSV with one bad row imports nothing, creates no set, and reports that row.
- [x] Quoted commas (`"Paris, France"`) survive import.
- [x] A non-admin can't create a general topic/set, edit a general set, or open a general set's question list (via UI, API, or anon-key queries).
  - Accepted: **playing** reveals the answers of the questions played, by design (at each reveal and in the review). A user who plays a general set many times can collect its answers. This protects only against looking up answers *during* a game.
- [x] Host A can't read or edit Host B's private topics, sets, or questions.
- [x] An anonymous session can't open `/dashboard` or call any host API.
- [x] Creating private topic "chemistry" when general "Chemistry" exists is refused.

## Left to the builder

CSV parser (e.g. `papaparse`; must handle quotes), UI layout, drag-and-drop vs buttons, optimistic updates.
