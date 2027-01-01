"use client";

import { useState } from "react";
import { AvatarPicker } from "@/components/avatar/AvatarPicker";

export type PlayerValues = { avatar: string; nickname: string };

/** Character and nickname, for joining and for editing in the lobby. `onSubmit` returns an error to show, or null when done. */
export default function PlayerForm({ initial, submitLabel, onSubmit, children }: {
  initial: PlayerValues; submitLabel: string; onSubmit: (values: PlayerValues) => Promise<string | null>; children?: React.ReactNode;
}) {
  const [avatar, setAvatar] = useState(initial.avatar);
  const [nickname, setNickname] = useState(initial.nickname);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(ev: React.FormEvent) {
    ev.preventDefault();
    if (busy) return;
    setBusy(true);
    setError("");
    const problem = await onSubmit({ avatar, nickname });
    if (problem === null) return; // the caller replaces this form
    setError(problem);
    setBusy(false);
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-4 text-left">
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
      <button type="submit" disabled={busy} className="min-h-14 rounded-2xl bg-accent px-6 text-xl font-black disabled:opacity-50">{submitLabel}</button>
      {children}
    </form>
  );
}
