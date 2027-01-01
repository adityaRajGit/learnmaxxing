# Story #5 — Topic picker and subject icons

Part of [question management → Topics](../02-question-management.md#topics) and [UI style → Icons](../05-ui-style-and-avatars.md#icons) · Issue [#5](https://github.com/adityaRajGit/learnmaxxing/issues/5) · [Plan](../../plans/features/05-topic-picker.md)

## Intent

New sets, CSV imports and document imports all ask for a topic. They share one picker, and a host can add a topic without leaving the form.

## Requirements

1. **Icons.** A preset list of 40 subject icons (Phosphor, fill weight). `book` is the default. The API refuses any icon that isn't on the list, and an unknown stored icon shows as the book.
2. **Dropdown.** Topics the host can see, in two groups: "General" and "Yours", each sorted by name. The chosen topic's icon shows next to it.
3. **"+ New topic"** opens a small panel inside the form with a name and an icon grid. Adding a topic selects it, closes the panel, and keeps everything else typed in the form.
4. **Admins** also see a "General (visible to everyone)" checkbox.
5. **Errors** from the API show next to the topic name field, for example "Chemistry already exists — pick it from the list."
6. Pressing Enter in the topic name adds the topic. It doesn't submit the form around it.
7. Works with a keyboard and a screen reader, and fits a 360 px phone. Icon tiles are at least 44 px.

## Where it appears first

`/sets/new`: topic + set name → creates an empty set through the #4 API and confirms it. Admins can tick "General" when the chosen topic is general. #7 adds the dashboard link, and #8 makes it open the set editor.

## Acceptance checks

- A host creates a topic without leaving the form they are in.
- Typing "chemistry" when general "Chemistry" exists shows the message.
- A guest or signed-out visitor opening `/sets/new` goes to `/login`.

## Out of scope

A screen for renaming and deleting topics (the API exists, no story covers the screen yet), and the import forms (#9, #32).
