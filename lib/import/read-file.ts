import "server-only";
import mammoth from "mammoth";
import { FILE_TYPES, type FileType } from "./rules";

/** A problem with the file itself. Its message is for the user. Such a run never uses up an import. */
export class FileError extends Error {}

export const TOO_LARGE = "Too large. Split it and import a section.";
const NO_TEXT = "Couldn't read any text from this file.";
/** Word files are zips, so a small one can unpack to gigabytes. 150 pages of text need far less than this. */
const MAX_XML_BYTES = 30 * 1024 * 1024;

export type FileContent = { kind: "pdf"; base64: string } | { kind: "text"; text: string };

/** Reads an uploaded file. The name isn't trusted: the content must match its type. */
export async function readFile(type: FileType, bytes: Buffer): Promise<FileContent> {
  if (bytes.length > FILE_TYPES[type].maxMb * 1024 * 1024) throw new FileError(TOO_LARGE);
  if (type === "pdf") return readPdf(bytes);
  const text = type === "docx" ? await readDocx(bytes) : readTxt(bytes);
  if (!text.trim()) throw new FileError(NO_TEXT);
  return { kind: "text", text };
}

const ZIP = Buffer.from("PK\x03\x04", "latin1");
const startsWith = (bytes: Buffer, start: Buffer) => bytes.subarray(0, start.length).equals(start);

function readPdf(bytes: Buffer): FileContent {
  // Some programs write a few bytes before the header, and PDF readers accept that.
  const real = bytes.subarray(0, 1024).includes("%PDF-") && !startsWith(bytes, ZIP) && !startsWith(bytes, Buffer.from("MZ"));
  if (!real) throw new FileError("This file isn't a PDF, only its name is. Export it as PDF and try again.");
  return { kind: "pdf", base64: bytes.toString("base64") };
}

function readTxt(bytes: Buffer): string {
  try {
    const text = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
    if (!text.includes("\0")) return text;
  } catch {} // not UTF-8
  throw new FileError("This file isn't UTF-8 text. Save it as UTF-8 or PDF and try again.");
}

async function readDocx(bytes: Buffer): Promise<string> {
  const notWord = new FileError("This file isn't a Word document, or it's locked with a password. Save it as .docx or PDF and try again.");
  const xml = startsWith(bytes, ZIP) ? xmlSize(bytes) : null;
  if (xml === null) throw notWord;
  if (xml > MAX_XML_BYTES) throw new FileError(TOO_LARGE);
  try {
    return (await mammoth.extractRawText({ buffer: bytes })).value;
  } catch {
    throw notWord; // for example a renamed .pptx, which is a zip too
  }
}

/** How big the XML in a zip says it is once unpacked, or null if it isn't a zip. */
function xmlSize(zip: Buffer): number | null {
  const end = zip.lastIndexOf("PK\x05\x06", undefined, "latin1");
  if (end < 0 || end + 22 > zip.length) return null;
  let at = zip.readUInt32LE(end + 16);
  let total = 0;
  for (let left = zip.readUInt16LE(end + 10); left > 0; left--) {
    if (at + 46 > zip.length || zip.readUInt32LE(at) !== 0x02014b50) return null;
    const nameLength = zip.readUInt16LE(at + 28);
    const name = zip.toString("utf8", at + 46, at + 46 + nameLength);
    if (/\.(xml|rels)$/i.test(name)) total += zip.readUInt32LE(at + 24);
    at += 46 + nameLength + zip.readUInt16LE(at + 30) + zip.readUInt16LE(at + 32);
  }
  return total;
}
