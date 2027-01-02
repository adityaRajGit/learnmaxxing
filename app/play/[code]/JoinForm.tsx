"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { CaptchaBox } from "@/components/CaptchaBox";
import { callApi } from "@/lib/api/client";
import { Captcha, CaptchaError } from "@/lib/auth/captcha";
import { saveProfile } from "@/lib/avatar/profile";
import { createClient } from "@/lib/supabase/client";
import PlayerForm, { type PlayerValues } from "./PlayerForm";

/** Signs in as a guest unless this browser already has a session. Returns what went wrong, or null. */
async function startSession(captcha: Captcha): Promise<string | null> {
  try {
    const { auth } = createClient();
    const { data: { session } } = await auth.getSession();
    if (session) return null;
    const { error } = await captcha.run((captchaToken) => auth.signInAnonymously({ options: { captchaToken } }));
    if (error) throw error.code === "captcha_failed" ? new CaptchaError() : error;
    return null;
  } catch (e) {
    return e instanceof CaptchaError ? e.message : "Could not connect. Try again.";
  }
}

export default function JoinForm({ code, signedIn, initial }: { code: string; signedIn: boolean; initial: PlayerValues }) {
  const router = useRouter();
  const [captcha] = useState(() => new Captcha());
  const session = useRef<Promise<string | null>>(null); // shared, so one visit never makes two guests

  useEffect(() => {
    if (!signedIn) session.current ??= startSession(captcha);
  }, [signedIn, captcha]);

  async function join(values: PlayerValues): Promise<string | null> {
    const problem = signedIn ? null : await (session.current ??= startSession(captcha));
    if (problem) {
      session.current = null; // the next tap tries again
      return problem;
    }
    const res = await callApi("POST", `/api/games/${code}/join`, values);
    if (res.error !== undefined) return res.error;
    // Only fills in the next game's form, so a failure here doesn't matter.
    await saveProfile(createClient(), values).catch(() => {});
    router.refresh();
    return null;
  }

  return (
    <PlayerForm initial={initial} submitLabel="Join game" onSubmit={join} optionsLast>
      {!signedIn && <CaptchaBox captcha={captcha} />}
      <p className="text-center text-sm">Sharing a device? Use a private window.</p>
    </PlayerForm>
  );
}
