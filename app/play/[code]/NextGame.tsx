"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { callApi } from "@/lib/api/client";
import type { PlayerState } from "@/lib/game/state";

const BIG = "btn min-h-16 w-full bg-pop text-xl";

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
    <div className="flex flex-col gap-4">
      {next && !busy
        ? <Link href={next} className={BIG}>Go to the next game</Link>
        : <button type="button" disabled={busy} onClick={playAgain} className={BIG}>Play again</button>}
      <p role="alert" className="alert">{error}</p>
      <Link href="/dashboard" className="link flex min-h-11 items-center self-center">Back to dashboard</Link>
    </div>
  );
}
