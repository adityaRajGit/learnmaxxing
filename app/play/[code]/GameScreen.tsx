"use client";

import { useRouter } from "next/navigation";
import { useGame } from "@/lib/game/use-game";
import Countdown from "./Countdown";
import EndGame from "./EndGame";
import FinalScreen from "./FinalScreen";
import Framed from "./Framed";
import Lobby from "./Lobby";
import QuestionScreen from "./QuestionScreen";
import RevealScreen, { revealSummary } from "./RevealScreen";

/** The live page: one screen per phase. */
export default function GameScreen({ code, playerId }: { code: string; playerId: string }) {
  const router = useRouter();
  const { state, clock, online, error, gone, refresh } = useGame(code, playerId);
  if (gone) {
    return (
      <Framed code={code}>
        <div className="flex flex-col gap-4">
          <p role="status" className="font-bold">You&apos;re no longer in this game.</p>
          <button type="button" onClick={() => router.refresh()} className="btn bg-accent">Join again</button>
        </div>
      </Framed>
    );
  }
  if (!state || !clock) return <Framed code={code}><p role="status">{error ?? "Loading the game…"}</p></Framed>;

  const playing = state.status === "starting" || ((state.status === "question" || state.status === "reveal") && state.question);
  return (
    <>
      {state.status === "lobby" && <Lobby state={state} online={online} refresh={refresh} />}
      {state.status === "starting" && (
        <div className="flex flex-1 flex-col items-center justify-center gap-10 py-10 text-center">
          <h1 className="title text-5xl lg:text-8xl">Get ready…</h1>
          {state.phase_deadline && <Countdown deadline={state.phase_deadline} clock={clock} hurryFrom={3} className="size-52 border-8 text-[7rem] lg:size-72 lg:text-[10rem]" />}
        </div>
      )}
      {state.status === "question" && state.question && <QuestionScreen key={state.question.index} state={state} clock={clock} refresh={refresh} />}
      {state.status === "reveal" && state.question && state.reveal && <RevealScreen key={state.question.index} state={state} clock={clock} />}
      {/* Always present, because screen readers only announce changes to text that is already there. */}
      <p role="status" className="sr-only">
        {state.status === "reveal" && revealSummary(state)}
        {state.next_code && !state.you.is_host && "The host is playing again. You can join the next game."}
      </p>
      {state.status === "finished" && <FinalScreen state={state} />}
      <p role="status" className="font-bold empty:hidden">{error}</p>
      {(playing || (state.you.is_host && state.status !== "finished")) && (
        <div className={`flex min-h-11 flex-wrap items-center justify-between gap-x-6 gap-y-2 ${playing ? "lg:order-first" : ""}`}>
          {playing && <p>Game code <span className="title text-xl tracking-widest">{code}</span></p>}
          {state.you.is_host && <EndGame code={code} refresh={refresh} />}
        </div>
      )}
    </>
  );
}
