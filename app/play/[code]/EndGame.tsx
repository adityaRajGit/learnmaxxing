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

  if (!asking) return <button type="button" onClick={() => setAsking(true)} className="link min-h-11 cursor-pointer">End game</button>;
  return (
    <section aria-label="End game" className="flex flex-wrap items-center gap-3">
      <p className="font-bold">End the game for everyone?</p>
      <div className="flex flex-wrap items-center gap-3">
        <button type="button" disabled={busy} onClick={end} className="btn btn-sm bg-pop">Yes, end it</button>
        <button type="button" disabled={busy} autoFocus onClick={() => setAsking(false)} className="btn btn-sm">Keep playing</button>
      </div>
      <p role="alert" className="alert">{error}</p>
    </section>
  );
}
