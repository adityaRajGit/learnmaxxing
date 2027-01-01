# Story #8 — Set editor

Part of [question management → Set editor](../02-question-management.md#set-editor-setsid) and [AI generation → Review](../04-ai-question-generation.md#review) · Issue [#8](https://github.com/adityaRajGit/learnmaxxing/issues/8) · [Plan](../../plans/features/08-set-editor.md)

## Intent

A host writes questions quickly, and later checks the ones AI drafted before anyone plays them.

## Who can open it

`/sets/[id]` is for the set's owner, or an admin for general sets. Any other host gets the 404 page, and guests go to `/login`. The dashboard links own sets here, and general sets for admins only. **+ New set** opens the new set here.

## Requirements

1. **Questions** in order: number, text, the 4 options with their letters, the correct one marked with a check and words (not colour alone), status, explanation, and source quote for AI questions.
2. **Add and edit** in a form with a radio button next to each option for the correct answer. Problems show next to their field, using the same rules as the server (#6). After adding, the form stays open and empty for the next question.
3. **Drafts to review** shows only drafts, each with a checkbox, plus "Publish selected" and "Publish all".
4. **Reorder** with Move up and Move down buttons. They work on phones and with a keyboard, and focus stays on the button. Hidden in the drafts view, where the order would mislead.
5. **Delete** asks first, inside the page. **Publish** and **Make draft** switch one question.
6. **Set details:** rename, move to another topic, delete the set. Deleting warns that the questions go with it, then returns to the dashboard.
7. If a change fails, the message shows and the list returns to what the server has.

## Acceptance checks

- Anyone but the owner (or an admin, for general sets) gets a 404.
- On a 360 px phone, a host can create, edit, reorder and publish questions.

## Out of scope

Drag and drop, undo, and editing many questions at once.
