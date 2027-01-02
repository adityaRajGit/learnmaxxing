"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { AvatarPicker } from "@/components/avatar/AvatarPicker";
import { saveProfile } from "@/lib/avatar/profile";
import { createClient } from "@/lib/supabase/client";

export default function ProfileForm({ initial }: { initial: { avatar: string; nickname: string } }) {
  const router = useRouter();
  const [avatar, setAvatar] = useState(initial.avatar);
  const [nickname, setNickname] = useState(initial.nickname);
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);

  async function save(ev: React.FormEvent) {
    ev.preventDefault();
    setBusy(true);
    setMsg("");
    try {
      const { error } = await saveProfile(createClient(), { avatar, nickname });
      setMsg(error ?? "Saved!");
      if (!error) router.refresh(); // the header shows the character and nickname
    } catch {
      setMsg("Could not save. Try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={save} className="flex flex-col gap-5">
      <AvatarPicker value={avatar} onChange={setAvatar} />
      <label className="flex flex-col gap-1.5 font-bold">
        Nickname
        <input value={nickname} maxLength={20} onChange={(e) => setNickname(e.target.value)} className="field" />
      </label>
      <p role="status" className="font-bold empty:hidden">{msg}</p>
      <button type="submit" disabled={busy} className="btn bg-accent">Save</button>
    </form>
  );
}
