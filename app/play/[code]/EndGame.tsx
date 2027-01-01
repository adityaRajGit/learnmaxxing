"use client";

import { useState } from "react";
import { callApi } from "@/lib/api/client";

/** Ends the game for everyone, after asking. */
export default function EndGame({ code, refresh }: { code: string; refresh: () => Promise<void> }) {
  const [asking, setAsking] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function end() {
    setBusy(true);
    setError("");
    const res = await callApi("POST", `/api/games/${code}/end`, {});
    if (res.error !== undefined) setError(res.error);
    else await refresh();
    setBusy(false);
  }

  if (!asking) return <button type="button" onClick={() => setAsking(true)} className="min-h-11 font-bold underline">End game</button>;
  return (
    <section aria-label="End game" className="flex flex-col gap-2">
      <p className="font-bold">End the game for everyone?</p>
      <div className="flex justify-center gap-2">
        <button type="button" disabled={busy} onClick={end} className="min-h-11 rounded-lg border-2 border-current/40 px-4 font-bold disabled:opacity-50">Yes, end it</button>
        <button type="button" disabled={busy} autoFocus onClick={() => setAsking(false)} className="min-h-11 px-4 font-bold underline">Keep playing</button>
      </div>
      <p role="alert" className="rounded-lg bg-white px-3 py-2 font-bold text-red-700 empty:hidden">{error}</p>
    </section>
  );
}
