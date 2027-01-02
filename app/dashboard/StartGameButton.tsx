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
    <div className="flex flex-col gap-2 max-sm:w-full">
      <button
        type="button"
        disabled={!playable || busy}
        aria-label={`Start game: ${topicName}`}
        onClick={start}
        className="btn min-h-16 bg-accent px-7 text-xl"
      >
        <Play weight="fill" size={24} aria-hidden /> Start game
      </button>
      {!playable && <p className="text-sm">Publish a question to play this topic.</p>}
      <p role="alert" className="alert text-sm">{error}</p>
    </div>
  );
}
