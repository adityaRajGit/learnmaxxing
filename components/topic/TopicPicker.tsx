"use client";

import { useId, useState } from "react";
import { Plus } from "@phosphor-icons/react/dist/ssr";
import { TopicIcon } from "./TopicIcon";
import { callApi } from "@/lib/api/client";
import { DEFAULT_ICON, SUBJECT_ICONS, type SubjectIcon } from "@/lib/content/icons";
import type { Topic } from "@/lib/content/types";

const field = "w-full min-w-0 rounded-lg border-2 border-ink/30 bg-white px-3 py-2";

type Props = {
  topics: Topic[];
  value: string;
  onChange: (topic: Topic | undefined) => void;
  /** Called with a topic made here. The parent adds it to `topics`. */
  onCreated: (topic: Topic) => void;
  isAdmin: boolean;
};

export function TopicPicker({ topics, value, onChange, onCreated, isAdmin }: Props) {
  const id = useId();
  const [adding, setAdding] = useState(false);
  const selected = topics.find((t) => t.id === value);
  const groups = [["General", topics.filter((t) => t.general)], ["Yours", topics.filter((t) => !t.general)]] as const;

  return (
    <div className="flex flex-col gap-2">
      <label htmlFor={`${id}-topic`}>Topic</label>
      <div className="flex items-center gap-2">
        <TopicIcon icon={selected?.icon ?? DEFAULT_ICON} size={28} />
        <select id={`${id}-topic`} required value={value} onChange={(e) => onChange(topics.find((t) => t.id === e.target.value))} className={field}>
          <option value="">Choose a topic</option>
          {groups.map(([label, list]) => list.length > 0 && (
            <optgroup key={label} label={label}>
              {list.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
            </optgroup>
          ))}
        </select>
      </div>
      {adding ? (
        <NewTopic
          isAdmin={isAdmin}
          onCancel={() => setAdding(false)}
          onCreated={(topic) => { onCreated(topic); onChange(topic); setAdding(false); }}
        />
      ) : (
        <button type="button" onClick={() => setAdding(true)} className="inline-flex min-h-11 items-center gap-1 self-start font-bold underline">
          <Plus weight="fill" aria-hidden /> New topic
        </button>
      )}
    </div>
  );
}

// Lives inside another form, so it is a plain group with buttons, not a nested <form>.
function NewTopic({ isAdmin, onCreated, onCancel }: { isAdmin: boolean; onCreated: (t: Topic) => void; onCancel: () => void }) {
  const id = useId();
  const [name, setName] = useState("");
  const [icon, setIcon] = useState<SubjectIcon>(DEFAULT_ICON);
  const [general, setGeneral] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function add() {
    if (busy) return;
    setBusy(true);
    setError("");
    const res = await callApi<{ topic: Topic }>("POST", "/api/topics", { name, icon, general });
    setBusy(false);
    if (res.data) onCreated(res.data.topic);
    else setError(res.error);
  }

  return (
    <div role="group" aria-label="New topic" className="flex flex-col gap-3 rounded-xl border-2 border-ink/20 p-4">
      <label className="flex flex-col gap-1">
        Topic name
        <input
          autoFocus
          value={name}
          aria-invalid={!!error}
          aria-describedby={`${id}-error`}
          onChange={(e) => { setName(e.target.value); setError(""); }}
          onKeyDown={(e) => {
            if (e.key !== "Enter" || e.nativeEvent.isComposing) return;
            e.preventDefault(); // don't submit the form around us
            add();
          }}
          className={field}
        />
      </label>
      <p id={`${id}-error`} role="alert" className="text-red-700 empty:hidden">{error}</p>
      <fieldset>
        <legend>Icon: <strong>{SUBJECT_ICONS[icon]}</strong></legend>
        <div className="mt-1 grid grid-cols-[repeat(auto-fill,minmax(2.75rem,1fr))] gap-1">
          {(Object.keys(SUBJECT_ICONS) as SubjectIcon[]).map((key) => (
            <span key={key} title={SUBJECT_ICONS[key]} className="relative flex h-11 items-center justify-center rounded-lg border-2 border-transparent has-checked:border-ink has-checked:bg-accent has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-ink">
              <input
                type="radio"
                name={`${id}-icon`}
                aria-label={SUBJECT_ICONS[key]}
                checked={icon === key}
                onChange={() => setIcon(key)}
                className="absolute inset-0 cursor-pointer opacity-0"
              />
              <TopicIcon icon={key} />
            </span>
          ))}
        </div>
      </fieldset>
      {isAdmin && (
        <label className="flex min-h-11 items-center gap-2">
          <input type="checkbox" checked={general} onChange={(e) => setGeneral(e.target.checked)} className="size-5" />
          General (visible to everyone)
        </label>
      )}
      <div className="flex gap-2">
        <button type="button" onClick={add} disabled={busy} className="min-h-11 rounded-lg bg-accent px-4 font-black disabled:opacity-50">Add topic</button>
        <button type="button" onClick={onCancel} className="min-h-11 rounded-lg px-4 font-bold underline">Cancel</button>
      </div>
    </div>
  );
}
