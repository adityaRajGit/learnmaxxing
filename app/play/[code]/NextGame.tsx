"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { callApi } from "@/lib/api/client";
import type { PlayerState } from "@/lib/game/state";

const BIG = "flex min-h-14 items-center justify-center rounded-2xl bg-accent px-6 text-xl font-black text-ink disabled:opacity-50";

/** What to do after a game: play again for the host, join the next one for everyone else. */
export default function NextGame({ state }: { state: PlayerState }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function playAgain() {
    setBusy(true);
    setError("");
    const res = await callApi<{ code: string }>("POST", `/api/games/${state.code}/play-again`, {});
    if (res.error === undefined) return router.push(`/play/${res.data.code}`);
    setError(res.error);
    setBusy(false);
  }

  const next = state.next_code && `/play/${state.next_code}`;
  if (!state.you.is_host) {
    return next ? <Link href={next} className={BIG}>Join next game</Link> : <p>If the host plays again, you can join from here.</p>;
  }
  return (
    <div className="flex flex-col gap-3">
      {next && !busy
        ? <Link href={next} className={BIG}>Go to the next game</Link>
        : <button type="button" disabled={busy} onClick={playAgain} className={BIG}>Play again</button>}
      <p role="alert" className="rounded-lg bg-white px-3 py-2 font-bold text-red-700 empty:hidden">{error}</p>
      <Link href="/dashboard" className="flex min-h-11 items-center justify-center font-bold underline">Back to dashboard</Link>
    </div>
  );
}
