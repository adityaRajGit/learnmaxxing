// @vitest-environment node
import { readFileSync } from "node:fs";
import { FileError, readFile, TOO_LARGE } from "./read-file";

vi.mock("server-only", () => ({}));
const fixture = (name: string) => readFileSync(`e2e/fixtures/${name}`);
const message = (type: "pdf" | "docx" | "txt", bytes: Buffer) => readFile(type, bytes).then(() => "read", (e) => { expect(e).toBeInstanceOf(FileError); return e.message as string; });

test("reads the same notes from PDF, DOCX and TXT", async () => {
  const pdf = fixture("notes.pdf");
  expect(await readFile("pdf", pdf)).toEqual({ kind: "pdf", base64: pdf.toString("base64") });
  const docx = await readFile("docx", fixture("notes.docx"));
  expect(docx).toMatchObject({ kind: "text", text: expect.stringMatching(/^Electrolysis splits water.*\n\nOxygen is produced at the anode\.\n\n/) });
  expect(await readFile("txt", Buffer.from("\uFEFFGrüße, 水"))).toEqual({ kind: "text", text: "Grüße, 水" });
});
test("a file that only has the right name is refused", async () => {
  const exe = Buffer.concat([Buffer.from("MZ\x90\0\x03", "latin1"), Buffer.alloc(64), Buffer.from("%PDF-1.4")]);
  for (const fake of [fixture("slides.pptx"), exe, Buffer.from("Hello")]) expect(await message("pdf", fake)).toMatch(/isn't a PDF/);
  for (const fake of [fixture("slides.pptx"), fixture("notes.pdf"), exe, ZIP_START]) expect(await message("docx", fake)).toMatch(/isn't a Word document/);
  for (const fake of [exe, fixture("notes.docx"), Buffer.from("Café", "latin1"), Buffer.from("Hello", "utf16le")]) expect(await message("txt", fake)).toMatch(/isn't UTF-8 text/);
});
const ZIP_START = Buffer.from("PK\x03\x04 and nothing else", "latin1");
test("a PDF with a few bytes before its header is fine", async () => {
  expect(await message("pdf", Buffer.concat([Buffer.from("\r\n\r\n"), fixture("notes.pdf")]))).toBe("read");
});
test("no text means no import", async () => {
  expect(await message("txt", Buffer.from(" \n\t "))).toBe("Couldn't read any text from this file.");
});
test("files that are too big are refused, also when they only get big once unpacked", async () => {
  expect(await message("pdf", Buffer.alloc(23 * 1024 * 1024 + 1))).toBe(TOO_LARGE);
  const bomb = Buffer.from(fixture("notes.docx"));
  const entry = bomb.lastIndexOf("word/document.xml") - 46; // its line in the zip's directory
  expect(bomb.readUInt32LE(entry)).toBe(0x02014b50);
  bomb.writeUInt32LE(4_000_000_000, entry + 24);
  expect(await message("docx", bomb)).toBe(TOO_LARGE);
});
