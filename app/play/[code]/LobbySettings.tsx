"use client";

import { useRef, useState } from "react";
import { callApi } from "@/lib/api/client";
import type { PlayerState } from "@/lib/game/state";

type Settings = { topicId?: string; setIds?: string[]; questionCount?: number; timePerQuestionSec?: number };
const FIELD = "w-full min-w-0 rounded-lg border-2 border-ink/30 bg-white px-3 py-2 font-normal";

/** Saves on Enter or when leaving the box, moved into the allowed range. */
function NumberSetting({ label, note, value, min, max, onSave }: {
  label: string; note: string; value: number; min: number; max: number; onSave: (n: number) => void;
}) {
  const [text, setText] = useState<string | null>(null); // null while not editing
  function commit() {
    setText(null);
    if (text === null || text.trim() === "" || !Number.isFinite(Number(text))) return;
    const n = Math.min(max, Math.max(min, Math.round(Number(text))));
    if (n !== value) onSave(n);
  }
  return (
    <label className="flex min-w-0 flex-1 flex-col gap-1 font-bold">
      {label}
      <input
        type="number" inputMode="numeric" min={min} max={max} disabled={max < min}
        value={text ?? value}
        onChange={(e) => setText(e.target.value)}
        onBlur={commit}
        onKeyDown={(e) => { if (e.key === "Enter") e.currentTarget.blur(); }}
        className={FIELD}
      />
      <span className="text-sm font-normal">{note}</span>
    </label>
  );
}

export const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;

/** The host's controls. Changes show at once and save one after another, so quick taps can't arrive out of order. */
export default function LobbySettings({ state, options, refresh }: {
  state: PlayerState; options: NonNullable<PlayerState["lobby_options"]>; refresh: () => Promise<void>;
}) {
  const url = `/api/games/${state.code}`;
  const [unsaved, setUnsaved] = useState<Settings>({});
  const [error, setError] = useState("");
  const [starting, setStarting] = useState(false);
  const queue = useRef(Promise.resolve());
  const waiting = useRef(0);

  function save(change: Settings) {
    setError("");
    setUnsaved((old) => ({ ...old, ...change }));
    waiting.current++;
    queue.current = queue.current.then(async () => {
      const res = await callApi("PATCH", url, change);
      if (res.error !== undefined) setError(res.error);
      if (--waiting.current > 0) return;
      await refresh();
      if (waiting.current === 0) setUnsaved({}); // from here the server's values show, also after a refusal
    });
  }

  async function start() {
    setStarting(true);
    await queue.current;
    const res = await callApi("POST", `${url}/start`, {});
    if (res.error !== undefined) setError(res.error);
    else await refresh();
    setStarting(false);
  }

  const { topic, pool, drafts } = state.settings!;
  const topicId = unsaved.topicId ?? topic?.id ?? "";
  const topics = topic && !options.topics.some((t) => t.id === topic.id) ? [topic, ...options.topics] : options.topics;
  const ticked = unsaved.setIds ?? options.sets.filter((s) => s.ticked).map((s) => s.id);

  function toggle(id: string, on: boolean) {
    const next = on ? [...ticked, id] : ticked.filter((x) => x !== id);
    if (next.length === 0) return setError("Tick at least one set.");
    save({ setIds: next });
  }

  return (
    <section aria-label="Settings" className="flex flex-col gap-4 text-left">
      <label className="flex flex-col gap-1 font-bold">
        Topic
        <select value={topicId} onChange={(e) => save({ topicId: e.target.value })} className={FIELD}>
          {!topicId && <option value="" disabled>Choose a topic</option>}
          {topics.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
        </select>
      </label>
      {/* These belong to the old topic until the new one is saved. */}
      <fieldset disabled={unsaved.topicId !== undefined} className="flex min-w-0 flex-col disabled:opacity-50">
        <legend className="font-bold">Sets</legend>
        {options.sets.map((s) => (
          <label key={s.id} className="flex min-h-11 items-center gap-2">
            <input type="checkbox" checked={ticked.includes(s.id)} onChange={(e) => toggle(s.id, e.target.checked)} className="size-5 shrink-0" />
            <span className="min-w-0 wrap-anywhere">{s.name} ({s.published})</span>
          </label>
        ))}
        {options.sets.length === 0 && <p>No sets here. Choose another topic.</p>}
      </fieldset>
      <div className="flex gap-4">
        <NumberSetting label="Questions" note={`of ${pool}`} min={1} max={pool}
          value={unsaved.questionCount ?? state.question_count} onSave={(questionCount) => save({ questionCount })} />
        <NumberSetting label="Seconds each" note="5 to 120" min={5} max={120}
          value={unsaved.timePerQuestionSec ?? state.time_per_question_sec} onSave={(timePerQuestionSec) => save({ timePerQuestionSec })} />
      </div>
      {drafts > 0 && <p>{plural(drafts, "draft")} won&apos;t be included.</p>}
      <p role="alert" className="font-bold text-red-700 empty:hidden">{error}</p>
      <button type="button" onClick={start} disabled={pool === 0 || starting} className="min-h-14 rounded-2xl bg-accent px-6 text-xl font-black disabled:opacity-50">
        Start game
      </button>
      {pool === 0 && <p>No questions to play. Tick a set with published questions.</p>}
    </section>
  );
}
