"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { LinkSimple, PencilSimple, X } from "@phosphor-icons/react";
import { TopicIcon } from "@/components/topic/TopicIcon";
import { callApi } from "@/lib/api/client";
import { saveProfile } from "@/lib/avatar/profile";
import type { PlayerState } from "@/lib/game/state";
import { createClient } from "@/lib/supabase/client";
import CodeTiles from "./CodeTiles";
import LobbySettings, { plural } from "./LobbySettings";
import PlayerForm, { type PlayerValues } from "./PlayerForm";
import PlayerList from "./PlayerList";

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
    <div className="flex flex-col gap-2">
      <button type="button" onClick={copy} className="btn">
        <LinkSimple weight="bold" size={20} aria-hidden /> Copy link
      </button>
      <p role="status" className="font-bold select-all wrap-anywhere empty:hidden">{message}</p>
    </div>
  );
}

function SettingsText({ state }: { state: PlayerState }) {
  const { topic, sets } = state.settings!;
  return (
    <section aria-label="Settings" className="flex flex-col gap-1">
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
    <div className="flex flex-col gap-6 lg:gap-8">
      <div>
        <p className="mb-3 text-lg lg:text-2xl">Go to <strong className="wrap-anywhere">{window.location.host}</strong> and type this code</p>
        <CodeTiles code={state.code} big />
      </div>
      <div className="grid items-start gap-8 lg:grid-cols-[minmax(0,1fr)_24rem]">
        <div className="card flex flex-col gap-5 p-4 [--lift:8px] sm:p-6 lg:order-last">
          {!you.is_host && <p className="title text-3xl">Waiting for the host to start…</p>}
          {state.lobby_options ? <LobbySettings state={state} options={state.lobby_options} refresh={refresh} /> : <SettingsText state={state} />}
          <CopyLink code={state.code} />
          {!you.is_host && <button type="button" disabled={busy} onClick={() => remove(you.id)} className="link min-h-11 cursor-pointer self-center">Leave game</button>}
        </div>
        <div className="flex min-w-0 flex-col gap-6">
          <p role="alert" className="alert">{error}</p>
          {editing && (
            <section aria-label="Edit your character" className="card p-4 sm:p-6">
              <PlayerForm initial={me} submitLabel="Save" onSubmit={saveMe}>
                <button type="button" onClick={() => setEditing(false)} className="link min-h-11 cursor-pointer self-center">Cancel</button>
              </PlayerForm>
            </section>
          )}
          <PlayerList state={state} online={online} action={(p) => {
            if (p.id === you.id) return <button type="button" aria-expanded={editing} onClick={() => setEditing(!editing)} className="btn btn-sm"><PencilSimple weight="bold" aria-hidden /> Edit</button>;
            return you.is_host && (
              <button type="button" disabled={busy} aria-label={`Remove ${p.nickname}`} title={`Remove ${p.nickname}`} onClick={() => remove(p.id)} className="group absolute -top-2 right-0 flex size-11 cursor-pointer items-center justify-center rounded-full">
                <span className="tag rounded-full p-1 group-hover:bg-pop"><X weight="bold" size={14} aria-hidden /></span>
              </button>
            );
          }} />
        </div>
      </div>
    </div>
  );
}
