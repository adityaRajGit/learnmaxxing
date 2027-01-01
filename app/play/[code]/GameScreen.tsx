"use client";

import { useRouter } from "next/navigation";
import { useGame } from "@/lib/game/use-game";
import Countdown from "./Countdown";
import EndGame from "./EndGame";
import Framed from "./Framed";
import Lobby from "./Lobby";
import PlayerList from "./PlayerList";
import QuestionScreen from "./QuestionScreen";

/** The live page: one screen per phase. */
export default function GameScreen({ code, playerId }: { code: string; playerId: string }) {
  const router = useRouter();
  const { state, clock, online, error, gone, refresh } = useGame(code, playerId);
  if (gone) {
    return (
      <Framed code={code}>
        <div className="flex flex-col gap-4">
          <p role="status" className="font-bold">You&apos;re no longer in this game.</p>
          <button type="button" onClick={() => router.refresh()} className="min-h-14 rounded-2xl bg-accent px-6 text-xl font-black">Join again</button>
        </div>
      </Framed>
    );
  }
  if (!state || !clock) return <Framed code={code}><p role="status">{error ?? "Loading the game…"}</p></Framed>;

  const playing = state.status === "starting" || (state.status === "question" && state.question);
  return (
    <>
      {state.status === "lobby" && <Framed code={code}><Lobby state={state} online={online} refresh={refresh} /></Framed>}
      {state.status === "starting" && (
        <div className="flex flex-col gap-6 py-16">
          <h1 className="text-3xl font-black">Get ready…</h1>
          {state.phase_deadline && <Countdown deadline={state.phase_deadline} clock={clock} className="text-9xl text-accent" />}
        </div>
      )}
      {state.status === "question" && state.question && <QuestionScreen key={state.question.index} state={state} clock={clock} refresh={refresh} />}
      {/* Issues #21 and #22 replace this with the reveal and the final ranking. */}
      {(state.status === "reveal" || state.status === "finished") && (
        <Framed code={code}>
          <div className="flex flex-col gap-4">
            <h2 className="text-2xl font-black">{state.status === "reveal" ? `Answer ${(state.current_index ?? 0) + 1} of ${state.question_count}` : "Game over"}</h2>
            {state.phase_deadline && <Countdown deadline={state.phase_deadline} clock={clock} className="text-5xl" />}
            <PlayerList state={state} online={online} />
          </div>
        </Framed>
      )}
      {playing && <p className="text-sm">Game code <span className="font-black tracking-widest">{code}</span></p>}
      {state.you.is_host && state.status !== "finished" && <EndGame code={code} refresh={refresh} />}
      <p role="status" className="text-sm empty:hidden">{error}</p>
    </>
  );
}
