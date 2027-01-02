"use client";

import { useEffect, useState } from "react";
import { Check } from "@phosphor-icons/react";
import { Avatar } from "@/components/avatar/Avatar";
import { callApi } from "@/lib/api/client";
import type { Clock } from "@/lib/game/clock";
import type { PlayerState } from "@/lib/game/state";
import { answerSize, AnswerRow, Book, BookTitle, QuestionText, Stamp } from "./Book";
import Countdown from "./Countdown";
import Standings from "./Standings";
import { TILES } from "./tiles";

function WhoAnswered({ state, children }: { state: PlayerState; children: React.ReactNode }) {
  const answered = state.answered ?? [];
  const size = state.players.length > 16 ? 26 : 36;
  return (
    <section>
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 font-bold lg:text-lg">
        {children}
        <h2>Answered {answered.length}/{state.players.length}</h2>
      </div>
      <ul aria-label="Who answered" className="mt-2 flex flex-wrap gap-1">
        {state.players.map((p) => {
          const done = answered.includes(p.id);
          return (
            // The key starts the animation when they answer.
            <li key={`${p.id} ${done}`} title={p.nickname} className={`relative ${done ? "motion-safe:animate-pop-in" : "opacity-40 grayscale"}`}>
              <Avatar code={p.avatar} label="" size={size} />
              {done && <Check weight="bold" size={16} aria-hidden className="absolute -right-1 -bottom-1 rounded-full border-2 border-ink bg-white p-px" />}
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

  const size = answerSize(question.options);
  return (
    <>
      <Book
        head={
          <>
            <BookTitle timer={state.phase_deadline && (
              <Countdown deadline={state.phase_deadline} clock={clock} hurryFrom={5} className="size-15 border-3 text-3xl lg:size-20 lg:border-4 lg:text-[2.4rem] 2xl:size-28 2xl:text-6xl" />
            )}>
              Question {question.index + 1} of {state.question_count}
            </BookTitle>
            <QuestionText>{question.text}</QuestionText>
          </>
        }
        answers={
          <div role="group" aria-label="Answers" className="flex flex-1 flex-col justify-center gap-3.5 lg:gap-4">
            {question.options.map((option, i) => (
              <button
                key={i}
                type="button"
                aria-pressed={locked === i}
                aria-disabled={locked !== null}
                aria-keyshortcuts={`${i + 1}`}
                onClick={() => answer(i)}
                className={`card press flex min-h-16 w-full text-left max-lg:[--lift:5px] lg:max-h-36 lg:flex-1 ${TILES[i].colour} ${
                  locked === null || locked === i ? "" : "opacity-50"}`}
              >
                <AnswerRow index={i} size={size} text={option}>
                  {locked === i && <Stamp><Check weight="bold" aria-hidden /> Locked in</Stamp>}
                </AnswerRow>
              </button>
            ))}
          </div>
        }
        foot={
          <div className="flex flex-col gap-3">
            <p role="alert" className="alert">{error}</p>
            <WhoAnswered state={state}>
              <p>{locked === null ? <>Pick an answer<span className="max-lg:hidden"> or press 1 to 4</span></> : "Waiting for the others."}</p>
            </WhoAnswered>
          </div>
        }
      />
      <p role="status" className="sr-only">{locked !== null && `Answer ${TILES[locked].letter} locked in.`}</p>
      <Standings state={state} />
    </>
  );
}
