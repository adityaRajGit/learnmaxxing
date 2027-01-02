import { Check, X } from "@phosphor-icons/react";
import type { Clock } from "@/lib/game/clock";
import type { PlayerState } from "@/lib/game/state";
import { answerSize, AnswerRow, Book, BookTitle, QuestionText, Stamp } from "./Book";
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
  const size = answerSize(question.options);
  return (
    <>
      <Book
        head={
          <>
            <BookTitle timer={state.phase_deadline && (
              <Countdown deadline={state.phase_deadline} clock={clock} className="size-12 border-3 text-xl lg:size-16 lg:text-3xl" />
            )}>
              Answer {question.index + 1} of {state.question_count}
            </BookTitle>
            <p className={`title flex items-center gap-2 self-start rounded-xl border-3 border-ink px-3 py-0.5 text-xl motion-safe:animate-stamp lg:-rotate-2 lg:px-5 lg:py-2 lg:text-4xl ${mine?.is_correct ? "bg-answer-b" : "bg-mute"}`}>
              {mine && (mine.is_correct ? <Check weight="bold" aria-hidden className="shrink-0" /> : <X weight="bold" aria-hidden className="shrink-0" />)}
              {ownResult(state)}
            </p>
            <QuestionText small>{question.text}</QuestionText>
          </>
        }
        answers={
          <ul aria-label="Answers" className="flex flex-1 flex-col justify-center gap-2.5 lg:gap-4">
            {question.options.map((option, i) => {
              const right = i === correct;
              const own = mine?.choice_index === i;
              return (
                <li
                  key={i}
                  className={`card flex min-h-14 lg:max-h-36 lg:flex-1 ${right ? `z-1 scale-102 motion-safe:animate-grow ${TILES[i].colour}` : "[--lift:0px] motion-safe:animate-fade-tile"}`}
                  style={right ? undefined : { "--tile": `var(--color-answer-${"abcd"[i]})` } as React.CSSProperties}
                >
                  <AnswerRow index={i} size={size} text={option} note={`${picks[i]} picked this`} letterColour={right ? "bg-white" : TILES[i].colour}>
                    {(right || own) && (
                      <span className="flex flex-col items-end gap-1 lg:flex-row lg:flex-wrap lg:gap-1.5">
                        {right && <Stamp><Check weight="bold" aria-hidden className="shrink-0" /> Correct answer</Stamp>}
                        {own && <Stamp>{right ? <Check weight="bold" aria-hidden className="shrink-0" /> : <X weight="bold" aria-hidden className="shrink-0" />} Your answer</Stamp>}
                      </span>
                    )}
                  </AnswerRow>
                </li>
              );
            })}
          </ul>
        }
        foot={explanation?.trim() && (
          <section className="rounded-xl border-3 border-ink bg-cream p-4">
            <h2 className="title text-xl 2xl:text-2xl">Why</h2>
            <p className="mt-1 whitespace-pre-line wrap-anywhere 2xl:text-xl">{explanation}</p>
          </section>
        )}
      />
      <Standings state={state} />
    </>
  );
}
