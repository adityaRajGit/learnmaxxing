"use client";

import { useRouter } from "next/navigation";
import type { Clock } from "@/lib/game/clock";
import type { PlayerState } from "@/lib/game/state";
import { useGame, useSecondsLeft } from "@/lib/game/use-game";
import EndGame from "./EndGame";
import Lobby from "./Lobby";
import PlayerList from "./PlayerList";

function Countdown({ deadline, clock }: { deadline: string; clock: Clock }) {
  const seconds = useSecondsLeft(deadline, clock);
  return <p role="timer" aria-label="Seconds left" className="text-5xl font-black tabular-nums">{seconds}</p>;
}

// Issues #20 to #22 replace these with real screens.
function title({ status, current_index, question_count }: PlayerState): string {
  const number = `${(current_index ?? 0) + 1} of ${question_count}`;
  if (status === "starting") return "Get ready…";
  if (status === "question") return `Question ${number}`;
  return status === "reveal" ? `Answer ${number}` : "Game over";
}

/** The live part of the page: one screen per phase. Issues #20 to #22 add the ones after the lobby. */
export default function GameScreen({ code, playerId }: { code: string; playerId: string }) {
  const router = useRouter();
  const { state, clock, online, error, gone, refresh } = useGame(code, playerId);
  if (gone) {
    return (
      <div className="flex flex-col gap-4">
        <p role="status" className="font-bold">You&apos;re no longer in this game.</p>
        <button type="button" onClick={() => router.refresh()} className="min-h-14 rounded-2xl bg-accent px-6 text-xl font-black">Join again</button>
      </div>
    );
  }
  if (!state || !clock) return <p role="status">{error ?? "Loading the game…"}</p>;
  return (
    <div className="flex flex-col gap-4">
      {state.status === "lobby" ? <Lobby state={state} online={online} refresh={refresh} /> : (
        <>
          <h2 className="text-2xl font-black">{title(state)}</h2>
          {state.phase_deadline && <Countdown deadline={state.phase_deadline} clock={clock} />}
          <PlayerList state={state} online={online} />
        </>
      )}
      {state.you.is_host && state.status !== "finished" && <EndGame code={code} refresh={refresh} />}
      <p role="status" className="text-sm empty:hidden">{error}</p>
    </div>
  );
}
