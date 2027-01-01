# Story #9 — CSV import

Part of [question management → CSV import](../02-question-management.md#csv-import) · Issue [#9](https://github.com/adityaRajGit/learnmaxxing/issues/9) · [Plan](../../plans/features/09-csv-import.md)

## Intent

A host turns a spreadsheet into a playable set in under a minute, and a mistake in the file never leaves half a set behind.

## Flow

1. The dashboard's **Import CSV** opens `/sets/import`, which has a template to download.
2. Pick a file, a topic (#5's picker) and a set name. The name starts as the file name without its extension.
3. **Check file** sends it to the server. Either every problem is listed, or a preview shows the number of questions and the first 5.
4. **Create set** makes the set with all its questions published, then opens the editor (#8).

Admins can also tick "General set" when the topic is general.

## File rules

- UTF-8, comma-separated, up to 1 MB and 500 questions. A byte order mark (added by Excel) is fine.
- The first row names the columns, in any order and any case. `question`, `option_a` to `option_d` and `correct` are required, `explanation` is optional, and other columns are ignored.
- `correct` is A–D in either case. Everything else follows the shared question rules (#6).
- Empty rows are skipped.

## Errors

- One bad row means nothing is imported and no set is created.
- Problems are listed by row: `Row 7: correct must be A–D (got "E")`. Row numbers match the spreadsheet: the header is row 1.
- A row with more values than the header is refused with a hint to quote text that contains commas. Otherwise its options would silently shift by one.
- At most 50 problems are listed, followed by how many more there are.

## Consistency

The server checks the file again on **Create set**; the preview is never trusted. The set and its questions are saved in one database step.

## Acceptance checks

- A 30-row file with one bad row creates no set and names that row.
- `"Paris, France"` survives the import.
- Imported questions are published, and the set's origin is CSV.

## Out of scope

Adding CSV rows to an existing set, other separators, and the document import (#32).
