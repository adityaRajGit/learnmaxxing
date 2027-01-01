"use client";

import { useState } from "react";
import { Play } from "@phosphor-icons/react/dist/ssr";

// Issue #11 makes this create a game.
export function StartGameButton({ topicName, playable }: { topicName: string; playable: boolean }) {
  const [clicked, setClicked] = useState(false);
  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
      <button
        type="button"
        disabled={!playable}
        aria-label={`Start game: ${topicName}`}
        onClick={() => setClicked(true)}
        className="inline-flex min-h-11 items-center gap-1 rounded-lg bg-accent px-4 font-black disabled:cursor-not-allowed disabled:bg-ink/10 disabled:text-ink/70"
      >
        <Play weight="fill" aria-hidden /> Start game
      </button>
      {!playable && <p className="text-sm">Publish a question to play this topic.</p>}
      <p role="status" className="text-sm empty:hidden">{clicked && "Games aren't ready yet."}</p>
    </div>
  );
}
