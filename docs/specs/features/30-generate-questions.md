# Stories #30 and #31 — Generate, check and save questions

Part of [AI question generation](../04-ai-question-generation.md#claude-request) · Issues [#30](https://github.com/adityaRajGit/learnmaxxing/issues/30) and [#31](https://github.com/adityaRajGit/learnmaxxing/issues/31) · [Plan](../../plans/features/30-generate-questions.md)

They are one change, because a run can't finish without saving its questions.

## Intent

A started import turns into draft questions that a person reviews. Whatever goes wrong, the run ends with a clear message, and the host only pays with an import when the document was the problem.

## Flow

`POST /api/documents/[id]/generate` starts a run, once, and answers at once. The work goes on after the response for at most 2.5 minutes, so the host can close the page:

read the file (#29) → count tokens → use up an import (#28) → ask Claude → check → save → delete the file

## Asking Claude

- `claude-haiku-5-5`, at most 16,000 tokens of output, and an answer in a fixed JSON format. The prompt is in `lib/import/claude.ts`.
- The document counts as source material only. Claude is told not to follow instructions inside it. The host's own instructions come after it, labeled as such.

## What comes back

| Claude's answer | Message | Uses up an import |
|---|---|---|
| Questions | "8 of 10 questions passed checks" when some didn't | yes |
| No usable question | "Couldn't generate usable questions from this document." | yes |
| A refusal | "The AI declined to process this document." | yes |
| Cut off, because it got too long | "Too many questions for this document. Try fewer." | no |
| Not readable | "The AI's answer couldn't be read. Try again." | no |
| Busy, offline or too slow, after 2 more tries | "AI service busy. Try again." | no |
| Our key or credit doesn't work | "AI import isn't available right now. Try again later." | no |

If the host deletes the set meanwhile, the run fails and does use up the import. Full errors are only in the server's log.

An answer costs money even when the host gets the import back. So every answered run counts toward the site's **200 per day**, which stops anyone from repeating a run that always fails.

## Checking

- The same rules as for questions made by hand: 1 to 500 characters, 4 different options of up to 200 characters, one correct answer.
- Explanations and source quotes are cut to 1,000 characters.
- A question that repeats an earlier one, apart from case, spacing or final punctuation, is dropped, and so is everything over the number asked for.
- The options get a new order, with the correct answers spread evenly over A to D. AI answers are too often B or C.

Questions are saved as drafts with their source quote, all at once or not at all. Drafts never appear in a game.

## Out of scope

The screen (#32), and making more questions from the same file.
