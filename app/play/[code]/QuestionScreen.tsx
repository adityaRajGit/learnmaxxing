"use client";

import { useEffect, useState } from "react";
import { Check } from "@phosphor-icons/react";
import { Avatar } from "@/components/avatar/Avatar";
import { callApi } from "@/lib/api/client";
import type { Clock } from "@/lib/game/clock";
import type { PlayerState } from "@/lib/game/state";
import Countdown from "./Countdown";
import Standings from "./Standings";

const TILES = [
  { letter: "A", colours: "bg-answer-a text-white" },
  { letter: "B", colours: "bg-answer-b text-white" },
  { letter: "C", colours: "bg-answer-c text-ink" },
  { letter: "D", colours: "bg-answer-d text-white" },
];

function WhoAnswered({ state }: { state: PlayerState }) {
  const answered = state.answered ?? [];
  return (
    <section>
      <h2 className="font-bold">Answered {answered.length}/{state.players.length}</h2>
      <ul aria-label="Who answered" className="mt-2 flex flex-wrap justify-center gap-2">
        {state.players.map((p) => {
          const done = answered.includes(p.id);
          return (
            <li key={p.id} title={p.nickname} className={`relative ${done ? "" : "opacity-50"}`}>
              <Avatar code={p.avatar} label="" size={32} />
              {done && <Check weight="bold" size={16} aria-hidden className="absolute -right-1 -bottom-1 rounded-full bg-white p-0.5 text-green-800" />}
              <span className="sr-only">{p.nickname} {done ? "has answered" : "hasn't answered"}</span>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

/** One question. Give it a `key` of the question index, so a new question starts fresh. */
export default function QuestionScreen({ state, clock, refresh }: { state: PlayerState; clock: Clock; refresh: () => Promise<void> }) {
  const question = state.question!;
  const [picked, setPicked] = useState<number | null>(null);
  const [error, setError] = useState("");
  const locked = state.you.answer?.choice_index ?? picked;

  async function answer(choice: number) {
    if (locked !== null) return;
    setPicked(choice);
    setError("");
    const res = await callApi<{ choice_index: number }>("POST", `/api/games/${state.code}/answer`,
      { question_index: question.index, choice_index: choice }, AbortSignal.timeout(5000));
    if (res.error !== undefined) {
      setPicked(null); // trying again is safe: the server keeps the first answer
      return setError(res.error);
    }
    setPicked(res.data.choice_index);
    await refresh();
  }

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      const choice = ["1", "2", "3", "4"].indexOf(e.key);
      if (choice >= 0 && !e.repeat && !e.ctrlKey && !e.altKey && !e.metaKey) void answer(choice);
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between gap-4">
        <h1 className="text-xl font-black">Question {question.index + 1} of {state.question_count}</h1>
        {state.phase_deadline && (
          <Countdown deadline={state.phase_deadline} clock={clock} className="flex size-16 shrink-0 items-center justify-center rounded-full bg-accent text-2xl text-ink" />
        )}
      </div>
      <p className="rounded-2xl bg-white p-4 text-left text-xl font-bold whitespace-pre-line text-ink wrap-anywhere">{question.text}</p>
      <div role="group" aria-label="Answers" className="grid grid-cols-2 gap-3">
        {question.options.map((option, i) => (
          <button
            key={i}
            type="button"
            aria-pressed={locked === i}
            aria-disabled={locked !== null}
            aria-keyshortcuts={`${i + 1}`}
            onClick={() => answer(i)}
            className={`flex min-h-20 flex-col items-start gap-1 rounded-2xl p-3 text-left font-bold transition-transform ${TILES[i].colours} ${
              locked === null ? "motion-safe:active:scale-95" : locked === i ? "outline-4 outline-offset-2 outline-white" : "opacity-60"}`}
          >
            <span className="flex w-full items-center justify-between gap-1">
              <span className="text-lg font-black">{TILES[i].letter}</span>
              {locked === i && <span className="flex items-center gap-1 text-sm"><Check weight="bold" aria-hidden /> Locked in</span>}
            </span>
            <span className="w-full wrap-anywhere">{option}</span>
          </button>
        ))}
      </div>
      <p role="status" className="sr-only">{locked !== null && `Answer ${TILES[locked].letter} locked in.`}</p>
      <p role="alert" className="rounded-lg bg-white px-3 py-2 font-bold text-red-700 empty:hidden">{error}</p>
      <WhoAnswered state={state} />
      <Standings state={state} />
    </div>
  );
}
