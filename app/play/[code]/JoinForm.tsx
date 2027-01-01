"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { AvatarPicker } from "@/components/avatar/AvatarPicker";
import { callApi } from "@/lib/api/client";
import { saveProfile } from "@/lib/avatar/profile";
import { createClient } from "@/lib/supabase/client";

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

export default function JoinForm({ code, signedIn, initial }: {
  code: string; signedIn: boolean; initial: { avatar: string; nickname: string };
}) {
  const router = useRouter();
  const [avatar, setAvatar] = useState(initial.avatar);
  const [nickname, setNickname] = useState(initial.nickname);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const session = useRef<Promise<boolean>>(null); // shared, so one visit never makes two guests

  useEffect(() => {
    if (!signedIn) session.current ??= startSession();
  }, [signedIn]);

  async function join(ev: React.FormEvent) {
    ev.preventDefault();
    if (busy) return;
    setBusy(true);
    setError("");
    if (!signedIn && !(await (session.current ??= startSession()))) {
      session.current = null; // the next tap tries again
      setError("Could not connect. Try again.");
      return setBusy(false);
    }
    const res = await callApi("POST", `/api/games/${code}/join`, { avatar, nickname });
    if (res.error !== undefined) {
      setError(res.error);
      return setBusy(false);
    }
    // Only fills in the next game's form, so a failure here doesn't matter.
    await saveProfile(createClient(), { avatar, nickname }).catch(() => {});
    router.refresh();
  }

  return (
    <form onSubmit={join} className="flex flex-col gap-4 text-left">
      <AvatarPicker value={avatar} onChange={setAvatar} />
      <label className="flex flex-col gap-1 font-bold">
        Nickname
        <input
          required
          value={nickname}
          maxLength={20}
          autoComplete="off"
          onChange={(e) => setNickname(e.target.value)}
          className="w-full rounded-lg border-2 border-ink/30 bg-white px-3 py-2 text-lg font-normal"
        />
      </label>
      <p role="alert" className="font-bold text-red-700 empty:hidden">{error}</p>
      <button type="submit" disabled={busy} className="min-h-14 rounded-2xl bg-accent px-6 text-xl font-black disabled:opacity-50">Join game</button>
      <p className="text-center text-sm">Sharing a device? Use a private window.</p>
    </form>
  );
}
