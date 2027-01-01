"use client";

import { useCallback, useEffect, useState } from "react";
import { Check, Minus, X } from "@phosphor-icons/react";
import { Avatar } from "@/components/avatar/Avatar";
import { callApi } from "@/lib/api/client";
import type { ReviewQuestion } from "@/lib/game/review";
import type { PlayerState } from "@/lib/game/state";
import { TILES } from "./tiles";

const RESULTS = {
  right: { text: "Right", Icon: Check, colour: "text-green-800" },
  wrong: { text: "Wrong", Icon: X, colour: "text-red-700" },
  no_answer: { text: "No answer", Icon: Minus, colour: "text-red-700" },
  joined_later: { text: "Joined later", Icon: Minus, colour: "" },
};
const SHOWN_AVATARS = 8;

function Question({ question: q, players }: { question: ReviewQuestion; players: PlayerState["players"] }) {
  const { text, Icon, colour } = RESULTS[q.result];
  const right = q.right.map((id) => players.find((p) => p.id === id)).filter((p) => p !== undefined);
  return (
    <li className="flex flex-col gap-3 rounded-2xl bg-white p-4 text-left text-ink">
      <div className="flex items-center justify-between gap-2 font-black">
        <span>Question {q.index + 1}</span>
        <span className={`flex items-center gap-1 ${colour}`}><Icon weight="bold" aria-hidden /> {text}</span>
      </div>
      <h3 className="font-bold whitespace-pre-line wrap-anywhere">{q.text}</h3>
      <ul aria-label="Options" className="flex flex-col gap-1">
        {q.options.map((option, i) => {
          const correct = i === q.correct_index;
          const own = i === q.choice_index;
          return (
            <li key={i} className={`flex items-start gap-2 rounded-lg border-2 p-2 ${correct ? "border-green-800 bg-green-50 font-bold" : own ? "border-red-700 bg-red-50" : "border-transparent"}`}>
              <span className={`flex size-6 shrink-0 items-center justify-center rounded-md text-sm font-black ${TILES[i].colours}`}>{TILES[i].letter}</span>
              <span className="min-w-0 flex-1">
                <span className="block wrap-anywhere">{option}</span>
                {correct && <span className="flex items-center gap-1 text-sm text-green-800"><Check weight="bold" aria-hidden /> Correct answer</span>}
                {own && <span className={`flex items-center gap-1 text-sm ${correct ? "text-green-800" : "text-red-700"}`}>{correct ? <Check weight="bold" aria-hidden /> : <X weight="bold" aria-hidden />} Your answer</span>}
              </span>
            </li>
          );
        })}
      </ul>
      {q.explanation?.trim() && <p className="whitespace-pre-line wrap-anywhere">{q.explanation}</p>}
      <div className="flex flex-wrap items-center gap-1 text-sm">
        <span className="mr-1 font-bold">{q.right.length} of {q.could_answer} right</span>
        {right.slice(0, SHOWN_AVATARS).map((p) => <span key={p.id} title={p.nickname}><Avatar code={p.avatar} label={p.nickname} size={24} /></span>)}
        {right.length > SHOWN_AVATARS && <span>+{right.length - SHOWN_AVATARS}</span>}
      </div>
    </li>
  );
}

/** Every question of a finished game, with the player's own answers. */
export default function Review({ state }: { state: PlayerState }) {
  const [questions, setQuestions] = useState<ReviewQuestion[] | null>(null);
  const [error, setError] = useState("");
  const [onlyMistakes, setOnlyMistakes] = useState(false);

  const load = useCallback(async () => {
    const res = await callApi<{ questions: ReviewQuestion[] }>("GET", `/api/games/${state.code}/review`);
    if (res.error !== undefined) return setError(res.error);
    setError("");
    setQuestions(res.data.questions);
  }, [state.code]);
  // eslint-disable-next-line react-hooks/set-state-in-effect -- it only sets state after the request
  useEffect(() => { void load(); }, [load]);

  if (!questions) {
    return error ? (
      <div className="flex flex-col items-center gap-2">
        <p role="alert" className="font-bold">{error}</p>
        <button type="button" onClick={load} className="min-h-11 font-bold underline">Try again</button>
      </div>
    ) : <p role="status">Loading the review…</p>;
  }
  const mine = state.standings!.find((s) => s.player_id === state.you.id)!;
  const shown = onlyMistakes ? questions.filter((q) => q.result === "wrong" || q.result === "no_answer") : questions;
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-lg font-black">You: {mine.correct_count}/{mine.answerable}</p>
        <label className="flex min-h-11 items-center gap-2 font-bold">
          <input type="checkbox" checked={onlyMistakes} onChange={(e) => setOnlyMistakes(e.target.checked)} className="size-5 accent-accent" /> Only my mistakes
        </label>
      </div>
      <p role="status" className="empty:hidden">{shown.length === 0 && "No mistakes. Well done!"}</p>
      <ol aria-label="Questions" className="flex flex-col gap-4">
        {shown.map((q) => <Question key={q.index} question={q} players={state.players} />)}
      </ol>
    </div>
  );
}
