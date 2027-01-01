import Papa from "papaparse";
import { checkQuestion, LETTERS, type QuestionContent } from "./question-rules";

export const CSV_MAX_BYTES = 1024 * 1024;
export const CSV_MAX_ROWS = 500;
const MAX_LISTED = 50;

const REQUIRED = ["question", "option_a", "option_b", "option_c", "option_d", "correct"];
const COLUMNS = [...REQUIRED, "explanation"];

export type CsvResult = { questions: QuestionContent[]; errors?: undefined } | { questions?: undefined; errors: string[] };

/** Reads a whole file of questions. One problem anywhere means no questions, only the list of problems. */
export function parseQuestionsCsv(text: string): CsvResult {
  // Row numbers match a spreadsheet, so empty rows are kept here and skipped below.
  const parsed = Papa.parse<string[]>(text.replace(/^\uFEFF/, ""), { delimiter: "," });
  const quote = parsed.errors.find((e) => e.type === "Quotes");
  if (quote) return { errors: [`Row ${(quote.row ?? 0) + 1}: a quote (") is missing or in the wrong place.`] };

  const [header = [], ...rows] = parsed.data;
  const names = header.map((h) => h.trim().toLowerCase());
  const missing = REQUIRED.filter((c) => !names.includes(c));
  if (missing.length > 0) {
    const hint = names.length === 1 && names[0].includes(";") ? " Save the file with commas, not semicolons." : "";
    return { errors: [`The first row must name the columns. Missing: ${missing.join(", ")}.${hint}`] };
  }
  const repeated = COLUMNS.find((c) => names.indexOf(c) !== names.lastIndexOf(c));
  if (repeated) return { errors: [`The column ${repeated} appears twice.`] };

  const filled = rows.map((cells, i) => ({ cells, row: i + 2 })).filter(({ cells }) => cells.some((c) => c.trim()));
  if (filled.length === 0) return { errors: ["The file has no questions."] };
  if (filled.length > CSV_MAX_ROWS) return { errors: [`The file has ${filled.length} questions. The limit is ${CSV_MAX_ROWS}.`] };

  const questions: QuestionContent[] = [];
  const errors: string[] = [];
  for (const { cells, row } of filled) {
    if (cells.slice(names.length).some((c) => c.trim())) {
      errors.push(`Row ${row}: has more values than the first row. Put quotes around text that contains commas.`);
      continue;
    }
    const cell = (column: string) => cells[names.indexOf(column)] ?? "";
    const correct = cell("correct").trim();
    const { value, problems } = checkQuestion({
      text: cell("question"),
      options: [cell("option_a"), cell("option_b"), cell("option_c"), cell("option_d")],
      correctIndex: (LETTERS as readonly string[]).indexOf(correct.toUpperCase()),
      explanation: cell("explanation"),
    });
    if (value) questions.push(value);
    else {
      for (const p of problems) {
        errors.push(`Row ${row}: ${p.field === "correctIndex" ? `correct must be A–D (got "${correct.slice(0, 20)}")` : p.message}`);
      }
    }
  }
  if (errors.length > MAX_LISTED) errors.splice(MAX_LISTED, Infinity, `…and ${errors.length - MAX_LISTED} more problems.`);
  return errors.length > 0 ? { errors } : { questions };
}
