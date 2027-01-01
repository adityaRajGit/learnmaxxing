// What can be imported. Shared by the API (which decides) and the import screen. No server code here.

const MB = 1024 * 1024;
/** PDFs are sent to Claude as base64, which is a third bigger, and a request can't be over 32 MB. */
export const FILE_TYPES = {
  pdf: { mime: "application/pdf", maxMb: 23 },
  docx: { mime: "application/vnd.openxmlformats-officedocument.wordprocessingml.document", maxMb: 32 },
  txt: { mime: "text/plain", maxMb: 32 },
} as const;
export type FileType = keyof typeof FILE_TYPES;

/** The type a file name claims. The server also checks the content. */
export function fileTypeOf(filename: string): FileType | null {
  const extension = /\.([^.]+)$/.exec(filename.trim())?.[1].toLowerCase() ?? "";
  return Object.hasOwn(FILE_TYPES, extension) ? (extension as FileType) : null;
}

/** Why a file can't be imported, or null. */
export function fileProblem(filename: string, bytes: number): string | null {
  const type = fileTypeOf(filename);
  if (!type) return /\.(pptx?|key|odp)$/i.test(filename.trim()) ? "Save your slides as PDF first." : "Choose a PDF, DOCX or TXT file.";
  if (!(bytes > 0)) return "The file is empty.";
  const { maxMb } = FILE_TYPES[type];
  return bytes > maxMb * MB ? `The file is bigger than ${maxMb} MB. Split it and import a section.` : null;
}

export const DIFFICULTIES = ["easy", "medium", "hard"] as const;
export const COUNT = { min: 5, max: 30, default: 10 };
export const INSTRUCTIONS_MAX = 300;
export type ImportSettings = { count: number; difficulty: (typeof DIFFICULTIES)[number]; instructions: string };

export type ImportRun = {
  id: string;
  createdAt: string;
  filename: string;
  status: "uploaded" | "generating" | "done" | "failed";
  /** Why it failed, in words for the user. */
  error: string | null;
  /** Questions asked for, and questions saved. */
  requested: number;
  saved: number | null;
  /** Whether it used up an import. "refunded" means it did, and the host got it back. */
  quota: "counted" | "refunded" | "unused";
  /** Null once the set is deleted. */
  set: { id: string; name: string } | null;
};

/** Each user's AI imports, for life. Admins don't have this limit. */
export const AI_IMPORTS_PER_USER = 3;
/** AI imports per UTC day across the whole site, admins included. Together with the spend limit in the Claude Console, this caps the bill. */
export const AI_IMPORTS_PER_DAY = 200;
