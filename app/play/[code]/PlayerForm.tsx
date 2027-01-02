"use client";

import { useState } from "react";
import { AvatarPicker } from "@/components/avatar/AvatarPicker";

export type PlayerValues = { avatar: string; nickname: string };

/** Character and nickname, for joining and for editing in the lobby. `onSubmit` returns an error to show, or null when done. */
export default function PlayerForm({ initial, submitLabel, onSubmit, optionsLast, children }: {
  initial: PlayerValues; submitLabel: string; onSubmit: (values: PlayerValues) => Promise<string | null>; optionsLast?: boolean; children?: React.ReactNode;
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
    <form onSubmit={submit}>
      <AvatarPicker value={avatar} onChange={setAvatar} optionsLast={optionsLast}>
        <label className="flex flex-col gap-1.5 text-lg font-bold">
          Nickname
          <input
            required
            value={nickname}
            maxLength={20}
            autoComplete="off"
            onChange={(e) => setNickname(e.target.value)}
            className="field text-xl"
          />
        </label>
        <p role="alert" className="alert">{error}</p>
        <button type="submit" disabled={busy} className="btn min-h-16 bg-accent text-2xl">{submitLabel}</button>
        {children}
      </AvatarPicker>
    </form>
  );
}
