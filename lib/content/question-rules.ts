// What a valid question is. Shared by the API (which decides), the form and the CSV import.

export const QUESTION_MAX = 500;
export const OPTION_MAX = 200;
export const EXPLANATION_MAX = 1000;
export const LETTERS = ["A", "B", "C", "D"] as const;

export type QuestionContent = { text: string; options: string[]; correctIndex: number; explanation: string | null };
export type QuestionProblem = { field: "text" | "options" | `options.${number}` | "correctIndex" | "explanation"; message: string };
export type QuestionCheck = { value: QuestionContent; problems?: undefined } | { value?: undefined; problems: QuestionProblem[] };

const trimmed = (v: unknown) => (typeof v === "string" ? v.trim() : "");
// Counts like Postgres char_length: an emoji is one character.
const fits = (s: string, max: number) => [...s].length <= max && !s.includes("\0");

/** Trims the input and returns either the question to save or every problem with it. */
export function checkQuestion(input: { text?: unknown; options?: unknown; correctIndex?: unknown; explanation?: unknown }): QuestionCheck {
  const problems: QuestionProblem[] = [];
  const text = trimmed(input.text);
  if (!text || !fits(text, QUESTION_MAX)) problems.push({ field: "text", message: `Question must be 1–${QUESTION_MAX} characters.` });

  const raw = Array.isArray(input.options) ? input.options : [];
  const options = raw.map(trimmed);
  if (options.length !== 4) {
    problems.push({ field: "options", message: "A question needs exactly 4 options." });
  } else {
    options.forEach((option, i) => {
      const first = options.findIndex((o) => o.toLowerCase() === option.toLowerCase());
      if (!option || !fits(option, OPTION_MAX)) {
        problems.push({ field: `options.${i}`, message: `Option ${LETTERS[i]} must be 1–${OPTION_MAX} characters.` });
      } else if (first < i) {
        problems.push({ field: `options.${i}`, message: `Option ${LETTERS[i]} is the same as option ${LETTERS[first]}.` });
      }
    });
  }

  const correctIndex = input.correctIndex;
  const validIndex = typeof correctIndex === "number" && Number.isInteger(correctIndex) && correctIndex >= 0 && correctIndex <= 3;
  if (!validIndex) problems.push({ field: "correctIndex", message: "Pick the correct answer." });

  const explanation = trimmed(input.explanation);
  const validExplanation = input.explanation == null || typeof input.explanation === "string";
  if (!validExplanation || !fits(explanation, EXPLANATION_MAX)) {
    problems.push({ field: "explanation", message: `Explanation can be up to ${EXPLANATION_MAX} characters.` });
  }

  if (problems.length > 0 || !validIndex) return { problems };
  return { value: { text, options, correctIndex, explanation: explanation || null } };
}
