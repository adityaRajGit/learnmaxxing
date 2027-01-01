import { Check, X } from "@phosphor-icons/react";
import type { Clock } from "@/lib/game/clock";
import type { PlayerState } from "@/lib/game/state";
import Countdown from "./Countdown";
import Standings from "./Standings";
import { TILES } from "./tiles";

function ownResult({ you, question }: PlayerState): string {
  if (you.joined_at_index > question!.index) return "You play from the next question";
  if (!you.answer) return "No answer, no points";
  return you.answer.is_correct ? `Correct! +${(you.answer.points ?? 0).toLocaleString("en")} points` : "Wrong, no points";
}

/** What a screen reader says when the answer appears. */
export function revealSummary(state: PlayerState): string {
  if (!state.question || !state.reveal) return "";
  const { correct_index: correct } = state.reveal;
  return `${ownResult(state)}. The answer is ${TILES[correct].letter}, ${state.question.options[correct]}.`;
}

/** The answer to the question everyone just saw. */
export default function RevealScreen({ state, clock }: { state: PlayerState; clock: Clock }) {
  const question = state.question!;
  const { correct_index: correct, explanation, picks } = state.reveal!;
  const mine = state.you.answer;
  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between gap-4">
        <h1 className="text-xl font-black">Answer {question.index + 1} of {state.question_count}</h1>
        {state.phase_deadline && (
          <Countdown deadline={state.phase_deadline} clock={clock} className="flex size-12 shrink-0 items-center justify-center rounded-full border-2 border-accent text-xl text-accent" />
        )}
      </div>
      <p className="flex items-center justify-center gap-2 text-2xl font-black">
        {mine && (mine.is_correct ? <Check weight="bold" aria-hidden className="text-accent" /> : <X weight="bold" aria-hidden />)}
        {ownResult(state)}
      </p>
      <p className="rounded-2xl bg-white p-4 text-left font-bold whitespace-pre-line text-ink wrap-anywhere">{question.text}</p>
      <ul aria-label="Answers" className="grid grid-cols-2 gap-3">
        {question.options.map((option, i) => {
          const right = i === correct;
          const own = mine?.choice_index === i;
          return (
            <li
              key={i}
              className={`flex min-h-20 flex-col items-start gap-1 rounded-2xl p-3 text-left font-bold ${
                right ? `${TILES[i].colours} z-10 scale-104 outline-4 outline-accent motion-safe:animate-grow` : "bg-white/10 text-white motion-safe:animate-fade-tile"}`}
              style={right ? undefined : { "--tile": `var(--color-answer-${"abcd"[i]})` } as React.CSSProperties}
            >
              <span className={`flex size-7 items-center justify-center rounded-lg font-black ${right ? "" : TILES[i].colours}`}>{TILES[i].letter}</span>
              <span className="w-full wrap-anywhere">{option}</span>
              {right && <span className="flex items-center gap-1 text-sm"><Check weight="bold" aria-hidden className="shrink-0" /> Correct answer</span>}
              {own && <span className="flex items-center gap-1 text-sm">{right ? <Check weight="bold" aria-hidden className="shrink-0" /> : <X weight="bold" aria-hidden className="shrink-0" />} Your answer</span>}
              <span className="mt-auto text-sm">{picks[i]} picked this</span>
            </li>
          );
        })}
      </ul>
      {explanation?.trim() && (
        <section className="rounded-2xl bg-white p-4 text-left text-ink">
          <h2 className="font-black">Why</h2>
          <p className="whitespace-pre-line wrap-anywhere">{explanation}</p>
        </section>
      )}
      <Standings state={state} />
    </div>
  );
}
