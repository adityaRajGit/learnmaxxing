# Story #29 — Read the uploaded file

Part of [AI question generation → Pipeline](../04-ai-question-generation.md#pipeline-server-side) · Issue [#29](https://github.com/adityaRajGit/learnmaxxing/issues/29) · [Plan](../../plans/features/29-read-files.md)

## Intent

Turn an uploaded file into something Claude can read, and refuse what can't work before it costs anything.

## Reading

The name of a file isn't trusted, so its content must match its type.

| Type | Check | Sent to Claude as |
|---|---|---|
| PDF | has a PDF header | the PDF itself, so scans and figures work |
| DOCX | is a zip with a Word document in it | its text, without images |
| TXT | is UTF-8 | its text |

A Word file is a zip, so a small one can unpack to gigabytes. One that says it holds over 30 MB of XML is refused without unpacking it.

## Size

At most **100,000 tokens**, which is about 40 to 50 PDF pages or 150 pages of text. Above that, Claude Haiku costs 5 times as much. Claude's token counting is free, and it counts the exact request that would be sent.

## Messages

None of these use up an import.

| Problem | Message |
|---|---|
| Too many tokens or too many MB | "Too large. Split it and import a section." |
| No text in a DOCX or TXT | "Couldn't read any text from this file." |
| Not a PDF inside | "This file isn't a PDF, only its name is. Export it as PDF and try again." |
| Not a Word document inside, or locked | "This file isn't a Word document, or it's locked with a password. Save it as .docx or PDF and try again." |
| Not UTF-8 | "This file isn't UTF-8 text. Save it as UTF-8 or PDF and try again." |
| Claude can't open the PDF | "Couldn't read this PDF. It may be damaged, locked with a password, or longer than 600 pages." |

If the counting itself fails, for example because Claude is busy, that is a failure on our side, and #30 handles it.

## Out of scope

Calling this from the site (#30), and older `.doc` files.
