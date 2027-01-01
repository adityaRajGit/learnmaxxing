"use client";

import { useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { callApi } from "@/lib/api/client";
import { saveProfile } from "@/lib/avatar/profile";
import { createClient } from "@/lib/supabase/client";
import PlayerForm, { type PlayerValues } from "./PlayerForm";

/** Signs in as a guest unless this browser already has a session. Returns whether there is one now. */
async function startSession(): Promise<boolean> {
  try {
    const { auth } = createClient();
    const { data: { session } } = await auth.getSession();
    return !!session || !(await auth.signInAnonymously()).error;
  } catch {
    return false;
  }
}

export default function JoinForm({ code, signedIn, initial }: { code: string; signedIn: boolean; initial: PlayerValues }) {
  const router = useRouter();
  const session = useRef<Promise<boolean>>(null); // shared, so one visit never makes two guests

  useEffect(() => {
    if (!signedIn) session.current ??= startSession();
  }, [signedIn]);

  async function join(values: PlayerValues): Promise<string | null> {
    if (!signedIn && !(await (session.current ??= startSession()))) {
      session.current = null; // the next tap tries again
      return "Could not connect. Try again.";
    }
    const res = await callApi("POST", `/api/games/${code}/join`, values);
    if (res.error !== undefined) return res.error;
    // Only fills in the next game's form, so a failure here doesn't matter.
    await saveProfile(createClient(), values).catch(() => {});
    router.refresh();
    return null;
  }

  return (
    <PlayerForm initial={initial} submitLabel="Join game" onSubmit={join}>
      <p className="text-center text-sm">Sharing a device? Use a private window.</p>
    </PlayerForm>
  );
}
