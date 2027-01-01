"use client";

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { secondsLeft, type Clock } from "./clock";
import { EMPTY_VIEW, followGame, type Follower, type GameView } from "./follow";

/** The live game for this player. Give the component a `key` of the code if the code can change. */
export function useGame(code: string, playerId: string): GameView & Pick<Follower, "refresh"> {
  const [view, setView] = useState(EMPTY_VIEW);
  const follower = useRef<Follower>(null);
  useEffect(() => {
    const current = follower.current = followGame(code, playerId, setView);
    return current.stop;
  }, [code, playerId]);
  const refresh = useCallback(async () => follower.current?.refresh(), []);
  return { ...view, refresh };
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
