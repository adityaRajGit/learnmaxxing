"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { TopicIcon } from "@/components/topic/TopicIcon";
import { TopicPicker } from "@/components/topic/TopicPicker";
import { callApi } from "@/lib/api/client";
import { DEFAULT_ICON } from "@/lib/content/icons";
import type { QuestionSet, Topic } from "@/lib/content/types";

export function SetDetails({ initialSet, initialTopics, isAdmin }: { initialSet: QuestionSet; initialTopics: Topic[]; isAdmin: boolean }) {
  const router = useRouter();
  const [set, setSet] = useState(initialSet);
  const [topics, setTopics] = useState(initialTopics);
  const [open, setOpen] = useState(false);
  const [name, setName] = useState(set.name);
  const [topicId, setTopicId] = useState(set.topicId);
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const topic = topics.find((t) => t.id === set.topicId);

  function toggle() {
    setName(set.name);
    setTopicId(set.topicId);
    setError("");
    setConfirming(false);
    setOpen(!open);
  }

  async function save(ev: React.FormEvent) {
    ev.preventDefault();
    setBusy(true);
    setError("");
    const res = await callApi<{ set: QuestionSet }>("PATCH", `/api/sets/${set.id}`, { name, topicId });
    setBusy(false);
    if (!res.data) return setError(res.error);
    setSet(res.data.set);
    setOpen(false);
  }

  async function remove() {
    setBusy(true);
    setError("");
    const res = await callApi("DELETE", `/api/sets/${set.id}`);
    if (res.error === undefined) return router.push("/dashboard");
    setBusy(false);
    setError(res.error);
  }

  return (
    <section aria-label="Set details" className="flex flex-col gap-4 rounded-2xl bg-white p-6 text-ink">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-2xl font-black wrap-anywhere">{set.name}</h1>
          <p className="flex items-center gap-1 text-sm">
            <TopicIcon icon={topic?.icon ?? DEFAULT_ICON} size={18} />
            <span className="wrap-anywhere">{topic?.name}{set.general && " · General set"}</span>
          </p>
        </div>
        <button type="button" aria-expanded={open} onClick={toggle} className="min-h-11 rounded-lg bg-ink/10 px-4 font-bold">
          {open ? "Close" : "Set details"}
        </button>
      </div>
      {open && (
        <form onSubmit={save} className="flex flex-col gap-4 border-t-2 border-ink/10 pt-4">
          <label className="flex flex-col gap-1">
            Set name
            <input required value={name} onChange={(e) => setName(e.target.value)} className="w-full rounded-lg border-2 border-ink/30 bg-white px-3 py-2" />
          </label>
          <TopicPicker
            topics={set.general ? topics.filter((t) => t.general) : topics}
            value={topicId}
            onChange={(t) => setTopicId(t?.id ?? "")}
            onCreated={(t) => setTopics((list) => [...list, t].sort((a, b) => a.name.localeCompare(b.name)))}
            isAdmin={isAdmin}
          />
          <p role="alert" className="text-red-700 empty:hidden">{error}</p>
          <div className="flex flex-wrap gap-2">
            <button type="submit" disabled={busy} className="min-h-11 rounded-lg bg-accent px-4 font-black disabled:opacity-50">Save details</button>
            {!confirming && (
              <button type="button" onClick={() => setConfirming(true)} className="min-h-11 rounded-lg px-4 font-bold text-red-700 underline">Delete set</button>
            )}
          </div>
          {confirming && (
            <div role="group" aria-label="Delete this set?" className="flex flex-col gap-2 rounded-xl border-2 border-red-700 p-4">
              <p>Delete <strong className="wrap-anywhere">{set.name}</strong> and all its questions? This can&apos;t be undone.</p>
              <div className="flex flex-wrap gap-2">
                <button type="button" disabled={busy} onClick={remove} className="min-h-11 rounded-lg bg-red-700 px-4 font-black text-white disabled:opacity-50">Delete set and questions</button>
                <button type="button" autoFocus onClick={() => setConfirming(false)} className="min-h-11 rounded-lg px-4 font-bold underline">Keep it</button>
              </div>
            </div>
          )}
        </form>
      )}
    </section>
  );
}
