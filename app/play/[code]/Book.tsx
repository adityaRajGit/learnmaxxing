import { TILES } from "./tiles";

/** An open book on a computer: `head` and `foot` on the left page, the answers on the right. On a phone: head, answers, foot. */
export function Book({ head, answers, foot }: { head: React.ReactNode; answers: React.ReactNode; foot: React.ReactNode }) {
  return (
    <div className="grid gap-4 lg:card lg:flex-1 lg:grid-cols-2 lg:grid-rows-[1fr_auto] lg:gap-0 lg:[--lift:10px]">
      <div className="flex min-w-0 flex-col gap-3 max-lg:card max-lg:p-4 lg:gap-5 lg:px-9 lg:pt-6 lg:pb-3">{head}</div>
      <div className="min-w-0 lg:col-start-2 lg:row-span-2 lg:row-start-1 lg:flex lg:flex-col lg:border-l-3 lg:border-dashed lg:border-fold lg:px-9 lg:py-6">{answers}</div>
      <div className="min-w-0 lg:col-start-1 lg:px-9 lg:pb-6">{foot}</div>
    </div>
  );
}

/** "Question 4 of 10" and the timer. */
export function BookTitle({ children, timer }: { children: React.ReactNode; timer: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-4">
      <h1 className="rounded-lg border-3 border-ink bg-pop px-3 py-1 font-bold lg:px-4 lg:py-1.5 lg:text-lg">{children}</h1>
      {timer}
    </div>
  );
}

/** Long texts get smaller, so an ordinary question fits the screen and a long one doesn't take it over. */
export function QuestionText({ children, small = false }: { children: string; /** On a phone: smaller, because everyone has just read it. */ small?: boolean }) {
  const size = children.length <= 70 ? `title ${small ? "text-[1.25rem]" : "text-[1.65rem]"} lg:text-[clamp(1.9rem,min(3.5vw,6.4vh),4.5rem)]`
    : children.length <= 180 ? `title ${small ? "text-[1.125rem]" : "text-[1.25rem]"} lg:text-[clamp(1.4rem,min(2.3vw,4.2vh),2.9rem)]` : "font-semibold lg:text-xl 2xl:text-2xl";
  return <p className={`whitespace-pre-line wrap-anywhere ${size}`}>{children}</p>;
}

/** The size that the longest of the answers needs. */
export function answerSize(options: string[]): string {
  const longest = Math.max(...options.map((o) => o.length));
  return longest <= 30 ? "text-lg lg:text-2xl 2xl:text-3xl" : longest <= 90 ? "lg:text-lg 2xl:text-2xl" : "text-sm lg:text-base 2xl:text-lg";
}

/** The inside of an answer: its letter, the text, and what comes after it. */
export function AnswerRow({ index, size, text, note, letterColour = "bg-white", children }: {
  index: number; size: string; text: string; note?: React.ReactNode; letterColour?: string; children?: React.ReactNode;
}) {
  return (
    <>
      <span className={`title flex w-13 shrink-0 items-center justify-center self-stretch rounded-l-[11px] border-r-3 border-ink text-3xl lg:w-20 lg:text-[2.6rem] ${letterColour}`}>{TILES[index].letter}</span>
      <span className="flex min-w-0 flex-1 flex-wrap items-center justify-between gap-x-3 gap-y-1 self-center px-3 py-2 lg:px-5">
        <span className="min-w-0">
          <span className={`block font-semibold wrap-anywhere ${size}`}>{text}</span>
          {note && <span className="block text-sm">{note}</span>}
        </span>
        {children}
      </span>
    </>
  );
}

/** A short text stamped onto an answer. */
export function Stamp({ children }: { children: React.ReactNode }) {
  return <span className="tag -rotate-5 border-3 motion-safe:animate-stamp max-lg:text-xs lg:px-3 lg:py-1 lg:text-base">{children}</span>;
}
