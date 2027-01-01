"use client";

import type { Clock } from "@/lib/game/clock";
import { useSecondsLeft } from "@/lib/game/use-game";

export default function Countdown({ deadline, clock, className }: { deadline: string; clock: Clock; className: string }) {
  const seconds = useSecondsLeft(deadline, clock);
  return <p role="timer" aria-label="Seconds left" className={`font-black tabular-nums ${className}`}>{seconds}</p>;
}
