"use client";

import { useState } from "react";
import { ArrowFatDown, ArrowFatUp, CheckCircle } from "@phosphor-icons/react/dist/ssr";
import { LETTERS, type QuestionContent } from "@/lib/content/question-rules";
import type { Question } from "@/lib/content/types";
import { QuestionForm } from "./QuestionForm";

const LETTER_COLOURS = ["bg-answer-a text-white", "bg-answer-b text-white", "bg-answer-c text-ink", "bg-answer-d text-white"];
const small = "min-h-11 rounded-lg px-3 font-bold underline";
const arrow = "flex size-11 items-center justify-center rounded-lg bg-ink/10 aria-disabled:opacity-40";

type Props = {
  question: Question;
  number: number;
  /** Only in the drafts view. */
  selection?: { checked: boolean; onChange: (checked: boolean) => void };
  /** Not in the drafts view. */
  move?: { first: boolean; last: boolean; by: (step: -1 | 1) => void };
  onSave: (content: QuestionContent) => Promise<{ error: string; field?: string } | undefined>;
  onStatus: () => void;
  onDelete: () => void;
};

export function QuestionItem({ question: q, number, selection, move, onSave, onStatus, onDelete }: Props) {
  const [mode, setMode] = useState<"view" | "edit" | "delete">("view");

  if (mode === "edit") {
    return (
      <QuestionForm
        question={q}
        onCancel={() => setMode("view")}
        onSave={async (content) => {
          const refused = await onSave(content);
          if (!refused) setMode("view");
          return refused;
        }}
      />
    );
  }
  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-start gap-3">
        {selection && (
          <label className="-m-2 flex size-11 shrink-0 items-center justify-center">
            <input type="checkbox" aria-label={`Select question ${number}`} checked={selection.checked} onChange={(e) => selection.onChange(e.target.checked)} className="size-5" />
          </label>
        )}
        <h3 className="min-w-0 grow font-bold whitespace-pre-line wrap-anywhere">{number}. {q.text}</h3>
        <span className={`shrink-0 rounded-full px-2 py-0.5 text-sm font-bold ${q.status === "draft" ? "bg-accent" : "bg-ink/10"}`}>
          {q.status === "draft" ? "Draft" : "Published"}
        </span>
      </div>
      <ol className="flex flex-col gap-1">
        {q.options.map((option, i) => (
          <li key={i} className={`flex items-center gap-2 rounded-lg p-1 ${i === q.correctIndex ? "bg-ink/10 font-bold" : ""}`}>
            <span className={`flex size-7 shrink-0 items-center justify-center rounded-md text-sm font-black ${LETTER_COLOURS[i]}`}>{LETTERS[i]}</span>
            <span className="min-w-0 wrap-anywhere">{option}</span>
            {i === q.correctIndex && (
              <span className="ml-auto inline-flex shrink-0 items-center gap-1 text-sm"><CheckCircle weight="fill" size={20} aria-hidden /> Correct</span>
            )}
          </li>
        ))}
      </ol>
      {q.explanation && <p className="text-sm whitespace-pre-line wrap-anywhere"><strong>Explanation:</strong> {q.explanation}</p>}
      {q.sourceQuote && <blockquote className="border-l-4 border-ink/20 pl-3 text-sm wrap-anywhere"><strong>From your document:</strong> {q.sourceQuote}</blockquote>}
      {mode === "delete" ? (
        <div role="group" aria-label={`Delete question ${number}?`} className="flex flex-wrap items-center gap-2 rounded-xl border-2 border-red-700 p-3">
          <p className="grow">Delete this question?</p>
          <button type="button" onClick={onDelete} className="min-h-11 rounded-lg bg-red-700 px-4 font-black text-white">Delete question</button>
          <button type="button" autoFocus onClick={() => setMode("view")} className={small}>Keep it</button>
        </div>
      ) : (
        <div className="flex flex-wrap items-center gap-1">
          {move && (
            <>
              <button type="button" id={`up-${q.id}`} aria-label={`Move question ${number} up`} aria-disabled={move.first} onClick={() => move.by(-1)} className={arrow}><ArrowFatUp weight="fill" aria-hidden /></button>
              <button type="button" id={`down-${q.id}`} aria-label={`Move question ${number} down`} aria-disabled={move.last} onClick={() => move.by(1)} className={arrow}><ArrowFatDown weight="fill" aria-hidden /></button>
            </>
          )}
          <button type="button" aria-label={`Edit question ${number}`} onClick={() => setMode("edit")} className={small}>Edit</button>
          <button type="button" aria-label={`${q.status === "draft" ? "Publish" : "Make draft:"} question ${number}`} onClick={onStatus} className={small}>{q.status === "draft" ? "Publish" : "Make draft"}</button>
          <button type="button" aria-label={`Delete question ${number}`} onClick={() => setMode("delete")} className={`${small} text-red-700`}>Delete</button>
        </div>
      )}
    </div>
  );
}
