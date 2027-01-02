"use client";

import { useState } from "react";
import { ArrowFatDown, ArrowFatUp, CheckCircle } from "@phosphor-icons/react/dist/ssr";
import { LETTERS, type QuestionContent } from "@/lib/content/question-rules";
import type { Question } from "@/lib/content/types";
import { QuestionForm } from "./QuestionForm";

const LETTER_COLOURS = ["bg-answer-a", "bg-answer-b", "bg-answer-c", "bg-answer-d"];
const small = "btn btn-sm";
const arrow = "btn btn-sm w-11 px-0";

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
            <input type="checkbox" aria-label={`Select question ${number}`} checked={selection.checked} onChange={(e) => selection.onChange(e.target.checked)} className="size-6" />
          </label>
        )}
        <h3 className="min-w-0 grow text-lg leading-snug font-bold whitespace-pre-line wrap-anywhere">{number}. {q.text}</h3>
        <span className={`tag shrink-0 ${q.status === "draft" ? "bg-accent" : ""}`}>
          {q.status === "draft" ? "Draft" : "Published"}
        </span>
      </div>
      <ol className="flex flex-col gap-1">
        {q.options.map((option, i) => (
          <li key={i} className={`flex items-center gap-2 rounded-lg border-2 p-1.5 ${i === q.correctIndex ? "border-good font-bold" : "border-transparent"}`}>
            <span className={`title flex size-8 shrink-0 items-center justify-center rounded-md border-2 border-ink ${LETTER_COLOURS[i]}`}>{LETTERS[i]}</span>
            <span className="min-w-0 wrap-anywhere">{option}</span>
            {i === q.correctIndex && (
              <span className="ml-auto inline-flex shrink-0 items-center gap-1 text-sm text-good"><CheckCircle weight="fill" size={20} aria-hidden /> Correct</span>
            )}
          </li>
        ))}
      </ol>
      {q.explanation && <p className="text-sm whitespace-pre-line wrap-anywhere"><strong>Explanation:</strong> {q.explanation}</p>}
      {q.sourceQuote && <blockquote className="border-l-4 border-fold pl-3 text-sm wrap-anywhere"><strong>From your document:</strong> {q.sourceQuote}</blockquote>}
      {mode === "delete" ? (
        <div role="group" aria-label={`Delete question ${number}?`} className="flex flex-wrap items-center gap-3 rounded-xl border-3 border-bad p-3">
          <p className="grow">Delete this question?</p>
          <button type="button" onClick={onDelete} className="btn btn-sm bg-bad text-white">Delete question</button>
          <button type="button" autoFocus onClick={() => setMode("view")} className={small}>Keep it</button>
        </div>
      ) : (
        <div className="flex flex-wrap items-center gap-3">
          {move && (
            <>
              <button type="button" id={`up-${q.id}`} aria-label={`Move question ${number} up`} aria-disabled={move.first} onClick={() => move.by(-1)} className={arrow}><ArrowFatUp weight="fill" aria-hidden /></button>
              <button type="button" id={`down-${q.id}`} aria-label={`Move question ${number} down`} aria-disabled={move.last} onClick={() => move.by(1)} className={arrow}><ArrowFatDown weight="fill" aria-hidden /></button>
            </>
          )}
          <button type="button" aria-label={`Edit question ${number}`} onClick={() => setMode("edit")} className={small}>Edit</button>
          <button type="button" aria-label={`${q.status === "draft" ? "Publish" : "Make draft:"} question ${number}`} onClick={onStatus} className={small}>{q.status === "draft" ? "Publish" : "Make draft"}</button>
          <button type="button" aria-label={`Delete question ${number}`} onClick={() => setMode("delete")} className={`${small} text-bad`}>Delete</button>
        </div>
      )}
    </div>
  );
}
