# Story #7 — Topics and sets on the dashboard

Part of [question management → Dashboard](../02-question-management.md#dashboard-dashboard) · Issue [#7](https://github.com/adityaRajGit/learnmaxxing/issues/7) · [Plan](../../plans/features/07-dashboard.md)

## Intent

A host sees everything they can play, and how much of it is ready.

## Requirements

1. One card per topic that has at least one set the host can see, sorted by name. The card shows the topic's icon and name, a **General** badge for general topics, and totals such as "2 sets · 148 published".
2. One row per set, general sets first, then the host's own:
   - **General set:** name, General badge, published count. Nothing else, and no link.
   - **Own set:** name, Yours badge, origin (Typed, CSV or AI), published count, and the draft count when there are drafts.
3. **+ New set** opens `/sets/new` (#5).
4. **Start game** on each topic is disabled, with the reason next to it, when the topic has no published questions. Issue #11 connects it. Until then it answers "Games aren't ready yet."
5. A host with no sets of their own sees "No sets of your own yet." and how to start, above any general topics.

## Security

Names and counts of general sets come from `list_general_sets` (#2's schema), which never returns questions. Own sets are read with the host's own session.

## Acceptance checks

- Counts match the database for general and private sets, including drafts.
- Another host's sets and topics never show.
- A guest session is sent to `/login`.
- Fits a 360 px phone, even with the longest names.

## Out of scope

Opening a set (#8), the CSV and document imports (#9, #32), starting a game (#11), and recent games (#24).
