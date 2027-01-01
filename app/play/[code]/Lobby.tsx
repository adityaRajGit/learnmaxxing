"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { LinkSimple } from "@phosphor-icons/react";
import { TopicIcon } from "@/components/topic/TopicIcon";
import { callApi } from "@/lib/api/client";
import { saveProfile } from "@/lib/avatar/profile";
import type { PlayerState } from "@/lib/game/state";
import { createClient } from "@/lib/supabase/client";
import LobbySettings, { plural } from "./LobbySettings";
import PlayerForm, { type PlayerValues } from "./PlayerForm";
import PlayerList from "./PlayerList";

const SMALL_BUTTON = "min-h-11 shrink-0 rounded-lg border-2 border-ink/30 px-3 font-bold disabled:opacity-50";

function CopyLink({ code }: { code: string }) {
  const [message, setMessage] = useState("");
  async function copy() {
    const link = `${window.location.origin}/play/${code}`;
    try {
      await navigator.clipboard.writeText(link);
      setMessage("Link copied.");
    } catch {
      setMessage(link); // no permission: show it, so it can be copied by hand
    }
  }
  return (
    <div className="flex flex-col items-center gap-2">
      <button type="button" onClick={copy} className={`inline-flex items-center gap-2 ${SMALL_BUTTON}`}>
        <LinkSimple weight="fill" aria-hidden /> Copy link
      </button>
      <p role="status" className="text-sm select-all wrap-anywhere empty:hidden">{message}</p>
    </div>
  );
}

function SettingsText({ state }: { state: PlayerState }) {
  const { topic, sets } = state.settings!;
  return (
    <section aria-label="Settings" className="flex flex-col gap-1 text-left">
      <p className="flex items-center gap-2 font-bold">
        {topic && <TopicIcon icon={topic.icon} />}
        <span className="min-w-0 wrap-anywhere">
          {topic?.name ?? "No topic"} · {plural(state.question_count, "question")} · {state.time_per_question_sec} s each
        </span>
      </p>
      <p className="text-sm wrap-anywhere">{sets.map((s) => s.name).join(", ")}</p>
    </section>
  );
}

export default function Lobby({ state, online, refresh }: { state: PlayerState; online: string[] | null; refresh: () => Promise<void> }) {
  const router = useRouter();
  const [editing, setEditing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const { you } = state;
  const url = `/api/games/${state.code}/players`;

  async function saveMe(values: PlayerValues): Promise<string | null> {
    const res = await callApi("PATCH", `${url}/me`, values);
    if (res.error !== undefined) return res.error;
    // Only fills in the next game's form, so a failure here doesn't matter.
    await Promise.all([refresh(), saveProfile(createClient(), values).catch(() => {})]);
    setEditing(false);
    return null;
  }

  async function remove(playerId: string) {
    setBusy(true);
    setError("");
    const res = await callApi("DELETE", `${url}/${playerId}`);
    if (res.error !== undefined) setError(res.error);
    else if (playerId === you.id) return router.push("/");
    await refresh();
    setBusy(false);
  }

  const me = state.players.find((p) => p.id === you.id)!;
  return (
    <div className="flex flex-col gap-6">
      <CopyLink code={state.code} />
      {state.lobby_options ? <LobbySettings state={state} options={state.lobby_options} refresh={refresh} /> : <SettingsText state={state} />}
      {!you.is_host && <p className="font-bold">Waiting for the host to start…</p>}
      <PlayerList state={state} online={online} action={(p) => {
        if (p.id === you.id) return <button type="button" aria-expanded={editing} onClick={() => setEditing(!editing)} className={SMALL_BUTTON}>Edit</button>;
        return you.is_host && <button type="button" disabled={busy} aria-label={`Remove ${p.nickname}`} onClick={() => remove(p.id)} className={SMALL_BUTTON}>Remove</button>;
      }} />
      <p role="alert" className="font-bold text-red-700 empty:hidden">{error}</p>
      {editing && (
        <section aria-label="Edit your character" className="rounded-2xl border-2 border-ink/20 p-4">
          <PlayerForm initial={me} submitLabel="Save" onSubmit={saveMe}>
            <button type="button" onClick={() => setEditing(false)} className="min-h-11 font-bold underline">Cancel</button>
          </PlayerForm>
        </section>
      )}
      {!you.is_host && <button type="button" disabled={busy} onClick={() => remove(you.id)} className="min-h-11 font-bold underline disabled:opacity-50">Leave game</button>}
    </div>
  );
}
