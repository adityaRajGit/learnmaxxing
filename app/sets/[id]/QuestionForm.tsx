"use client";

import { useId, useRef, useState } from "react";
import { checkQuestion, LETTERS, type QuestionContent } from "@/lib/content/question-rules";
import type { Question } from "@/lib/content/types";

const box = "w-full min-w-0 rounded-lg border-2 border-ink/30 bg-white px-3 py-2 aria-invalid:border-red-700";
const EMPTY = { text: "", options: ["", "", "", ""], correctIndex: undefined as number | undefined, explanation: "" };

type Props = {
  question?: Question;
  /** Saves and returns the server's message if it refuses. */
  onSave: (content: QuestionContent) => Promise<{ error: string; field?: string } | undefined>;
  onCancel: () => void;
};

export function QuestionForm({ question, onSave, onCancel }: Props) {
  const id = useId();
  const form = useRef<HTMLFormElement>(null);
  const [draft, setDraft] = useState(question ? { ...question, correctIndex: question.correctIndex as number | undefined, explanation: question.explanation ?? "" } : EMPTY);
  const [problems, setProblems] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);

  function change(next: Partial<typeof EMPTY>, field: string) {
    setDraft((d) => ({ ...d, ...next }));
    setProblems((p) => ({ ...p, [field]: "", form: "" }));
  }
  const focusField = (field: string) => form.current?.querySelector<HTMLElement>(`[data-field="${field}"]`)?.focus();

  async function save(ev: React.FormEvent) {
    ev.preventDefault();
    if (busy) return;
    const check = checkQuestion(draft);
    if (check.problems) {
      setProblems(Object.fromEntries(check.problems.map((p) => [p.field, p.message])));
      focusField(check.problems[0].field);
      return;
    }
    setBusy(true);
    const refused = await onSave(check.value);
    setBusy(false);
    if (refused) return setProblems({ [refused.field ?? "form"]: refused.error });
    if (!question) {
      setDraft(EMPTY);
      setProblems({});
      focusField("text");
    }
  }

  // Ties an input to its message for screen readers.
  const described = (field: string) => ({ "data-field": field, "aria-invalid": !!problems[field], "aria-describedby": `${id}-${field}` });
  const problem = (field: string) => <p id={`${id}-${field}`} className="text-sm font-bold text-red-700 empty:hidden">{problems[field]}</p>;

  return (
    <form ref={form} noValidate onSubmit={save} aria-label={question ? "Edit question" : "New question"} className="flex flex-col gap-4">
      <div className="flex flex-col gap-1">
        <label htmlFor={`${id}-text-input`}>Question</label>
        <textarea id={`${id}-text-input`} rows={2} autoFocus value={draft.text} onChange={(e) => change({ text: e.target.value }, "text")} className={box} {...described("text")} />
        {problem("text")}
      </div>
      <fieldset className="flex flex-col gap-2">
        <legend className="mb-1">Options. Mark the correct one.</legend>
        {LETTERS.map((letter, i) => (
          <div key={letter} className="flex flex-col gap-1">
            <div className="flex items-center gap-2">
              <label className="flex size-11 shrink-0 cursor-pointer items-center justify-center gap-1 font-black">
                <input
                  type="radio"
                  name={`${id}-correct`}
                  aria-label={`${letter} is correct`}
                  checked={draft.correctIndex === i}
                  onChange={() => change({ correctIndex: i }, "correctIndex")}
                  className="size-5"
                  {...(i === 0 ? described("correctIndex") : {})}
                />
                {letter}
              </label>
              <input
                aria-label={`Option ${letter}`}
                value={draft.options[i]}
                onChange={(e) => change({ options: draft.options.map((o, j) => (j === i ? e.target.value : o)) }, `options.${i}`)}
                className={box}
                {...described(`options.${i}`)}
              />
            </div>
            {problem(`options.${i}`)}
          </div>
        ))}
        {problem("correctIndex")}
      </fieldset>
      <div className="flex flex-col gap-1">
        <label htmlFor={`${id}-explanation-input`}>Explanation (optional)</label>
        <textarea id={`${id}-explanation-input`} rows={2} value={draft.explanation} onChange={(e) => change({ explanation: e.target.value }, "explanation")} className={box} {...described("explanation")} />
        {problem("explanation")}
      </div>
      <p role="alert" className="font-bold text-red-700 empty:hidden">{problems.form}</p>
      <div className="flex gap-2">
        <button type="submit" aria-disabled={busy} className="min-h-11 rounded-lg bg-accent px-4 font-black aria-disabled:opacity-50">{question ? "Save question" : "Add question"}</button>
        <button type="button" onClick={onCancel} className="min-h-11 rounded-lg px-4 font-bold underline">{question ? "Cancel" : "Done"}</button>
      </div>
    </form>
  );
}
