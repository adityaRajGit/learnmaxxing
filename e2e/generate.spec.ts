import { test, expect } from "@playwright/test";
import { admin, apiFor, guestSession } from "./helpers";
import { fileExists, fixture, forgetRuns, importer, requireFakeClaude } from "./import-helpers";

test.beforeAll(requireFakeClaude);
test.afterAll(forgetRuns);

const notes = { name: "notes.txt", bytes: "Oxygen is produced at the anode.\nMore." };
const drafts = async (setId: string) => (await admin.from("questions").select("text, options, correct_index, explanation, source_quote, status").eq("set_id", setId).order("position")).data!;

test("PDF, DOCX and TXT become draft questions, and the files are deleted", async () => {
  const { start, finished, session } = await importer();
  const ids = [await start(fixture("notes.pdf"), "", 8), await start(fixture("notes.docx")), await start(notes)];
  const quotes = ["From the PDF.", "Electrolysis splits water into hydrogen and oxygen.", "Oxygen is produced at the anode."];
  for (const [i, id] of ids.entries()) {
    const run = await finished(id);
    const count = i === 0 ? 8 : 5;
    expect(run).toMatchObject({ status: "done", error: null, requested: count, saved: count, quota: "counted", set: { name: "Notes" } });
    const questions = await drafts(run.set!.id);
    expect(questions).toHaveLength(count);
    for (const [n, q] of questions.entries()) {
      expect(q).toMatchObject({ text: `Generated question ${n + 1}?`, explanation: `Explanation ${n + 1}.`, source_quote: quotes[i], status: "draft" });
      expect(q.options[q.correct_index]).toBe(`Right ${n + 1}`);
    }
    expect(new Set(questions.map((q) => q.correct_index)).size).toBe(4); // spread over A to D
    await expect.poll(() => fileExists(session, id)).toBe(false);
  }
});

test("only usable questions are saved", async () => {
  const { start, finished } = await importer();
  const run = await finished(await start(notes, "test: partial", 10));
  expect(run).toMatchObject({ status: "done", requested: 10, saved: 8 });
  expect((await drafts(run.set!.id)).map((q) => q.text)).not.toContain("Generated question 1?");
});

test("failures on our side give the import back, and the set and file are gone", async () => {
  const { start, finished, session } = await importer();
  // 3 of these and then one that works, so it also shows that they don't use up the host's 3 imports.
  const failures = { outage: "AI service busy. Try again.", "too-long": "Too many questions for this document. Try fewer." };
  for (const [scenario, error] of [...Object.entries(failures), ["outage", failures.outage]]) {
    const id = await start(notes, `test: ${scenario}`);
    expect(await finished(id)).toMatchObject({ status: "failed", error, quota: "refunded", set: null });
    await expect.poll(() => fileExists(session, id)).toBe(false);
  }
  expect(await finished(await start(notes))).toMatchObject({ status: "done" });
});

test("without credit, neither a text nor a PDF is blamed, and no import is used", async () => {
  const { start, finished } = await importer();
  for (const file of [notes, fixture("notes.pdf")]) {
    expect(await finished(await start(file, "test: no-credit"))).toMatchObject({ status: "failed", error: "AI import isn't available right now. Try again later.", quota: "unused", set: null });
  }
});

test("problems with the file don't use up an import", async () => {
  const { start, finished, api } = await importer();
  const failures: [Parameters<typeof start>[0], string, string | RegExp][] = [
    [{ ...fixture("slides.pptx"), name: "slides.pdf" }, "", /^This file isn't a PDF/],
    [{ name: "empty.txt", bytes: " \n " }, "", "Couldn't read any text from this file."],
    [notes, "test: too-large", "Too large. Split it and import a section."],
  ];
  for (const [file, instructions, error] of failures) {
    const run = await finished(await start(file, instructions));
    expect(run).toMatchObject({ status: "failed", quota: "unused", set: null });
    expect(run.error).toMatch(error);
  }
  const { body } = await api("POST", "/api/documents", { filename: "late.txt", size: 5, topicId: (await api("POST", "/api/topics", { name: "Late" })).body.topic.id, name: "Late" });
  await api("POST", `/api/documents/${body.id}/generate`, {});
  expect(await finished(body.id)).toMatchObject({ status: "failed", error: "The upload didn't finish. Try again.", quota: "unused" });
});

test("a refusal, an unusable answer and a deleted set use up an import, and the 4th is refused", async () => {
  const { start, upload, run, finished, api, topic } = await importer();
  const waiting = await upload(notes);
  expect(await finished(await start(notes, "test: refusal"))).toMatchObject({ status: "failed", error: "The AI declined to process this document.", quota: "counted", set: null });
  expect(await finished(await start(notes, "test: unusable"))).toMatchObject({ error: "Couldn't generate usable questions from this document.", quota: "counted", set: null });
  const slow = await start(notes, "test: slow");
  await expect.poll(async () => (await run(slow)).quota).toBe("counted");
  await api("DELETE", `/api/sets/${(await run(slow)).set!.id}`);
  expect(await finished(slow)).toMatchObject({ status: "failed", error: "The set was deleted before its questions were ready.", quota: "counted" });

  expect(await api("POST", "/api/documents", { filename: "a.txt", size: 5, topicId: topic.id, name: "Fourth" })).toMatchObject({ status: 403, body: { error: "You've used all 3 AI imports." } });
  expect((await api("POST", `/api/documents/${waiting}/generate`, {})).status).toBe(202); // uploaded before they ran out
  expect(await finished(waiting)).toMatchObject({ status: "failed", error: "You've used all 3 AI imports.", quota: "unused" });
});

test("a run starts once, and only for its host", async () => {
  const [host, other] = [await importer(), await importer()];
  const id = await host.upload(notes);
  const path = `/api/documents/${id}/generate`;
  expect((await (await apiFor())("POST", path, {})).status).toBe(401);
  expect((await (await apiFor(await guestSession()))("POST", path, {})).status).toBe(401);
  expect((await other.api("POST", path, {})).status).toBe(404);
  const results = await Promise.all([1, 2, 3].map(() => host.api("POST", path, {})));
  expect(results.map((r) => r.status).sort()).toEqual([202, 409, 409]);
  expect(await host.finished(id)).toMatchObject({ status: "done", saved: 5 });
});
