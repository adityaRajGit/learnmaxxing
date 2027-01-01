"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Play } from "@phosphor-icons/react/dist/ssr";
import { callApi } from "@/lib/api/client";

export function StartGameButton({ topicId, topicName, playable }: { topicId: string; topicName: string; playable: boolean }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function start() {
    setBusy(true);
    setError("");
    const res = await callApi<{ code: string }>("POST", "/api/games", { topicId });
    if (res.data) return router.push(`/play/${res.data.code}`); // stay busy, so a second tap can't make a second game
    setBusy(false);
    setError(res.error);
  }

  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
      <button
        type="button"
        disabled={!playable || busy}
        aria-label={`Start game: ${topicName}`}
        onClick={start}
        className="inline-flex min-h-11 items-center gap-1 rounded-lg bg-accent px-4 font-black disabled:cursor-not-allowed disabled:bg-ink/10 disabled:text-ink/70"
      >
        <Play weight="fill" aria-hidden /> Start game
      </button>
      {!playable && <p className="text-sm">Publish a question to play this topic.</p>}
      <p role="alert" className="text-sm font-bold text-red-700 empty:hidden">{error}</p>
    </div>
  );
}
