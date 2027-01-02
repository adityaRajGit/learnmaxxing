"use client";

import type { Clock } from "@/lib/game/clock";
import { useSecondsLeft } from "@/lib/game/use-game";

/** The seconds left in a circle. From `hurryFrom` seconds on it is red and beats every second. */
export default function Countdown({ deadline, clock, hurryFrom = -1, className }: { deadline: string; clock: Clock; hurryFrom?: number; className: string }) {
  const seconds = useSecondsLeft(deadline, clock);
  const hurry = seconds <= hurryFrom;
  return (
    <p role="timer" aria-label="Seconds left" className={`title flex shrink-0 rotate-6 items-center justify-center rounded-full border-ink tabular-nums transition-colors ${hurry ? "bg-pop" : "bg-accent"} ${className}`}>
      <span key={hurry ? seconds : "calm"} className={hurry ? "motion-safe:animate-tick" : seconds > 99 ? "text-[.75em]" : ""}>{seconds}</span>
    </p>
  );
}
