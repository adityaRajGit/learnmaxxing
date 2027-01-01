# Story #28 — Import limits and refunds

Part of [AI question generation → Limits](../04-ai-question-generation.md#limits) · Issue [#28](https://github.com/adityaRajGit/learnmaxxing/issues/28) · [Plan](../../plans/features/28-import-limits.md)

## Intent

Anyone can sign up, so these limits are what prevents an unexpected AI bill.

## Counting

- Each user has **3 imports, for life**. The whole site has **200 per UTC day**. Admins skip the first limit and count toward the second. Both numbers are in `lib/import/rules.ts`.
- A run counts just before the paid Claude call, in one database step. Steps that arrive together take turns, so 5 runs with 1 import left count exactly once.
- Runs refused before that (wrong file, too large, limit reached) never count.
- A host with no imports left is refused before uploading anything.

| Refused because of | Message |
|---|---|
| the user's limit | "You've used all 3 AI imports." |
| the day's limit | "AI imports are paused for today. Try tomorrow." |

## When a run fails

- A failure on our side gives the import back. A refusal by the AI, or a document without usable questions, doesn't.
- The set is deleted if it is still empty. A set the host already added questions to stays.
- The run itself always stays, as the record of what was used. Deleting a set never gives an import back.

## Stuck runs

Checked whenever a status is read, for everyone's runs, so there is no scheduled job:

- generating for over 5 minutes: "Generation timed out. Try again.", refunded
- uploaded but not started within 15 minutes, for example because the tab was closed: "The upload didn't finish. Try again.", no import used

Files of runs that are over are deleted at the same time, in case the run couldn't do it itself.

## Out of scope

Paying for more imports.
