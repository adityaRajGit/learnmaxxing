"use client";

import { useCallback, useEffect, useState, useSyncExternalStore } from "react";
import { secondsLeft, type Clock } from "./clock";
import { EMPTY_VIEW, followGame, type GameView } from "./follow";

/** The live game for this player. Give the component a `key` of the code if the code can change. */
export function useGame(code: string, playerId: string): GameView {
  const [view, setView] = useState(EMPTY_VIEW);
  useEffect(() => followGame(code, playerId, setView), [code, playerId]);
  return view;
}

/** Whole seconds until a server deadline. Re-renders only when the number changes. */
export function useSecondsLeft(deadline: string, clock: Clock): number {
  const subscribe = useCallback((onTick: () => void) => {
    const id = setInterval(onTick, 100);
    return () => clearInterval(id);
  }, []);
  const read = () => secondsLeft(deadline, clock.offset);
  return useSyncExternalStore(subscribe, read, read);
}
