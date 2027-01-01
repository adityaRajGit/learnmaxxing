"use client";

import { useEffect, useEffectEvent, useState } from "react";
import { callApi } from "@/lib/api/client";
import type { ImportRun } from "@/lib/import/rules";

/** Follows an import: asks for its status every 2 seconds while it is generating, and calls `onEnd` once when it is over. */
export function useRun(initial: ImportRun | null, onEnd: (run: ImportRun) => void) {
  const [run, setRun] = useState(initial);
  const ended = useEffectEvent(onEnd);
  const id = run?.status === "generating" ? run.id : null;
  useEffect(() => {
    if (!id) return;
    const stop = new AbortController();
    const timer = setInterval(async () => {
      const res = await callApi<{ run: ImportRun }>("GET", `/api/documents/${id}`, undefined, stop.signal);
      if (stop.signal.aborted || !res.data || res.data.run.status === "generating") return;
      stop.abort(); // a slower answer must not end it twice
      setRun(res.data.run);
      ended(res.data.run);
    }, 2000);
    return () => { stop.abort(); clearInterval(timer); };
  }, [id]);
  return [run, setRun] as const;
}
