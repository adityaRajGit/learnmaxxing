import { ApiError } from "@/lib/api/errors";
import { fileProblem, fileTypeOf } from "./rules";
import { readSettings } from "./settings";

test("the type comes from the last extension, in any case", () => {
  expect(fileTypeOf("Unit 3.notes.PDF ")).toBe("pdf");
  expect(fileTypeOf("a.docx")).toBe("docx");
  for (const name of ["a.pdf.exe", "pdf", "a.doc", "a.constructor", ""]) expect(fileTypeOf(name)).toBeNull();
});
test("files are refused with a reason", () => {
  expect(fileProblem("a.pdf", 23 * 1024 * 1024)).toBeNull();
  expect(fileProblem("a.pdf", 23 * 1024 * 1024 + 1)).toBe("The file is bigger than 23 MB. Split it and import a section.");
  expect(fileProblem("a.docx", 32 * 1024 * 1024)).toBeNull();
  expect(fileProblem("a.txt", 0)).toBe("The file is empty.");
  expect(fileProblem("a.pptx", 9)).toBe("Save your slides as PDF first.");
  expect(fileProblem("a.exe", 9)).toBe("Choose a PDF, DOCX or TXT file.");
});
test("settings get defaults and are checked", () => {
  expect(readSettings({})).toEqual({ count: 10, difficulty: "medium", instructions: "" });
  expect(readSettings({ count: 30, difficulty: "hard", instructions: "  Focus on acids. " })).toEqual({ count: 30, difficulty: "hard", instructions: "Focus on acids." });
  expect(readSettings({ instructions: "😀".repeat(300) }).instructions).toHaveLength(600);
  for (const bad of [{ count: 4 }, { count: 31 }, { count: 7.5 }, { count: "10" }, { difficulty: "extreme" }, { instructions: "x".repeat(301) }, { instructions: 5 }]) {
    expect(() => readSettings(bad)).toThrow(ApiError);
  }
});
