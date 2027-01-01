import { checkQuestion, EXPLANATION_MAX, type QuestionContent } from "@/lib/content/question-rules";

export type Draft = QuestionContent & { sourceQuote: string | null };

const QUOTE_MAX = 1000;
const cut = (value: unknown, max: number) => (typeof value === "string" ? [...value.replaceAll("\0", "").trim()].slice(0, max).join("").trim() : "");
/** Two questions are the same if only their case, spacing or final punctuation differs. */
const sameKey = (text: string) => text.normalize("NFKC").toLowerCase().replace(/\s+/g, " ").replace(/[\s.?!:]+$/, "");

function shuffle<T>(items: T[]): T[] {
  const all = [...items];
  for (let i = all.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [all[i], all[j]] = [all[j], all[i]];
  }
  return all;
}

/** Keeps the usable questions of Claude's answer, at most `max`, and puts their options in a new order. */
export function pickQuestions(answer: unknown, max: number): Draft[] {
  const raw = (answer as { questions?: unknown } | null)?.questions;
  const kept = new Map<string, Draft>();
  for (const q of Array.isArray(raw) ? raw : []) {
    if (typeof q !== "object" || q === null || kept.size === max) continue;
    const { value } = checkQuestion({ text: q.text, options: q.options, correctIndex: q.correct, explanation: cut(q.explanation, EXPLANATION_MAX) });
    if (value && !kept.has(sameKey(value.text))) kept.set(sameKey(value.text), { ...value, sourceQuote: cut(q.source_quote, QUOTE_MAX) || null });
  }
  // AI answers are too often B or C. Dealing out A to D evenly also works for a handful of questions.
  const questions = [...kept.values()];
  const places = shuffle(questions.map((_, i) => i % 4));
  return questions.map((q, i) => {
    const options = shuffle(q.options.filter((_, o) => o !== q.correctIndex));
    options.splice(places[i], 0, q.options[q.correctIndex]);
    return { ...q, options, correctIndex: places[i] };
  });
}
