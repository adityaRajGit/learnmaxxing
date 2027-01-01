"use client";

import { Avatar } from "@/components/avatar/Avatar";
import type { Clock } from "@/lib/game/clock";
import { useGame, useSecondsLeft } from "@/lib/game/use-game";

function Countdown({ deadline, clock }: { deadline: string; clock: Clock }) {
  const seconds = useSecondsLeft(deadline, clock);
  return <p role="timer" aria-label="Seconds left" className="text-5xl font-black tabular-nums">{seconds}</p>;
}

/** The live part of the page. Issues #17 and #20 replace this with the lobby and the questions. */
export default function GameScreen({ code, playerId }: { code: string; playerId: string }) {
  const { state, clock, online, error } = useGame(code, playerId);
  if (!state || !clock) return <p role="status">{error ?? "Loading the game…"}</p>;
  return (
    <div className="flex flex-col gap-4">
      {state.phase_deadline && <Countdown deadline={state.phase_deadline} clock={clock} />}
      <section className="text-left">
        <h2 className="font-bold">Players ({state.players.length})</h2>
        <ul aria-label="Players" className="mt-2 flex flex-col gap-2">
          {state.players.map((p) => (
            <li key={p.id} className="flex items-center gap-2">
              <Avatar code={p.avatar} label="" size={32} />
              <span className="min-w-0 flex-1 wrap-anywhere">{p.nickname}</span>
              {online && <span className="text-sm">{online.includes(p.id) ? "online" : "offline"}</span>}
            </li>
          ))}
        </ul>
      </section>
      <p role="status" className="text-sm empty:hidden">{error}</p>
    </div>
  );
}
