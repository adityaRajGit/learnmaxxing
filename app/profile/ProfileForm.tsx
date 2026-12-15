"use client";

import { useState } from "react";
import { AvatarPicker } from "@/components/avatar/AvatarPicker";
import { saveProfile } from "@/lib/avatar/profile";
import { createClient } from "@/lib/supabase/client";

export default function ProfileForm({ initial }: { initial: { avatar: string; nickname: string } }) {
  const [avatar, setAvatar] = useState(initial.avatar);
  const [nickname, setNickname] = useState(initial.nickname);
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);

  async function save(ev: React.FormEvent) {
    ev.preventDefault();
    setBusy(true);
    setMsg("");
    const { error } = await saveProfile(createClient(), { avatar, nickname });
    setBusy(false);
    setMsg(error ?? "Saved!");
  }

  return (
    <form onSubmit={save} className="flex flex-col gap-4">
      <AvatarPicker value={avatar} onChange={setAvatar} />
      <label className="flex flex-col gap-1">
        Nickname
        <input value={nickname} maxLength={20} onChange={(e) => setNickname(e.target.value)} className="w-full rounded-lg border border-ink/20 px-3 py-2" />
      </label>
      {msg && <p role="status">{msg}</p>}
      <button type="submit" disabled={busy} className="rounded-lg bg-accent px-4 py-2 font-display text-ink disabled:opacity-50">Save</button>
    </form>
  );
}
