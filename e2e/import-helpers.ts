import { readFileSync } from "node:fs";
import { expect } from "@playwright/test";
import { admin, apiFor, hostSession, type Session } from "./helpers";
import type { ImportRun } from "../lib/import/rules";

export const fixture = (name: string) => ({ name, bytes: readFileSync(`e2e/fixtures/${name}`) });
type File = { name: string; bytes: Buffer | string };
const TYPES: Record<string, string> = { pdf: "application/pdf", txt: "text/plain", docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document" };
export const mimeOf = (name: string) => TYPES[name.split(".").pop()!];

const runs: string[] = [];
/** Removes the runs made by these tests, so they don't add up to the site's limit for the day. Call in afterAll. */
export const forgetRuns = async () => { await admin.from("documents").delete().in("id", runs); };
export const remember = (id: string) => { runs.push(id); return id; };

/** A host with a topic who can import. `start` uploads the file and starts the run, like the page does. */
export async function importer(email?: string) {
  const session = await hostSession(email);
  const api = await apiFor(session);
  const { topic } = (await api("POST", "/api/topics", { name: "Chemistry" })).body;
  async function upload(file: File, instructions = "", count = 5): Promise<string> {
    const { status, body } = await api("POST", "/api/documents", { filename: file.name, size: file.bytes.length, topicId: topic.id, name: "Notes", count, instructions });
    expect(status, JSON.stringify(body)).toBe(201);
    const { error } = await session.db.storage.from("documents").upload(body.path, new Blob([new Uint8Array(Buffer.from(file.bytes))], { type: mimeOf(file.name) }));
    expect(error).toBeNull();
    return remember(body.id);
  }
  async function start(file: File, instructions?: string, count?: number): Promise<string> {
    const id = await upload(file, instructions, count);
    expect(await api("POST", `/api/documents/${id}/generate`, {})).toMatchObject({ status: 202, body: { run: { id, status: "generating" } } });
    return id;
  }
  const run = async (id: string): Promise<ImportRun> => (await api("GET", `/api/documents/${id}`)).body.run;
  async function finished(id: string): Promise<ImportRun> {
    await expect.poll(async () => (await run(id)).status, { timeout: 15_000, intervals: [200] }).toMatch(/done|failed/);
    return run(id);
  }
  return { session, api, topic: topic as { id: string; name: string }, upload, start, run, finished };
}

/**
 * Stops unless the app talks to the fake Claude, so that these tests can never spend money. Call in beforeAll.
 * The real Claude refuses this file in its free token count, and only the fake one gets further.
 */
export async function requireFakeClaude(): Promise<void> {
  const host = await importer();
  const { error } = await host.finished(await host.start({ name: "probe.txt", bytes: "word ".repeat(200_000) }, "test: refusal"));
  if (error !== "The AI declined to process this document.") {
    throw new Error(`The app on port 3000 doesn't use the fake Claude ("${error}"). Stop it, and Playwright will start one that does.`);
  }
}

export async function fileExists(session: Session, id: string): Promise<boolean> {
  const { data: { user } } = await session.db.auth.getUser();
  const { data, error } = await admin.storage.from("documents").list(`${user!.id}/${id}`);
  if (error) throw error;
  return data.length > 0;
}
