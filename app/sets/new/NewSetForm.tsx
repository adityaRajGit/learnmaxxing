"use client";

import { useState } from "react";
import { TopicPicker } from "@/components/topic/TopicPicker";
import { callApi } from "@/lib/api/client";
import type { QuestionSet, Topic } from "@/lib/content/types";

export default function NewSetForm({ initialTopics, isAdmin }: { initialTopics: Topic[]; isAdmin: boolean }) {
  const [topics, setTopics] = useState(initialTopics);
  const [topic, setTopic] = useState<Topic>();
  const [name, setName] = useState("");
  const [general, setGeneral] = useState(false);
  const [error, setError] = useState("");
  const [created, setCreated] = useState("");
  const [busy, setBusy] = useState(false);

  async function create(ev: React.FormEvent) {
    ev.preventDefault();
    setBusy(true);
    setError("");
    setCreated("");
    const res = await callApi<{ set: QuestionSet }>("POST", "/api/sets", {
      topicId: topic?.id, name, general: general && !!topic?.general,
    });
    setBusy(false);
    if (!res.data) return setError(res.error);
    setCreated(res.data.set.name);
    setName("");
  }

  return (
    <form onSubmit={create} className="flex flex-col gap-4">
      <TopicPicker
        topics={topics}
        value={topic?.id ?? ""}
        onChange={setTopic}
        onCreated={(t) => setTopics((list) => [...list, t].sort((a, b) => a.name.localeCompare(b.name)))}
        isAdmin={isAdmin}
      />
      <label className="flex flex-col gap-1">
        Set name
        <input required value={name} onChange={(e) => setName(e.target.value)} className="w-full rounded-lg border-2 border-ink/30 bg-white px-3 py-2" />
      </label>
      {isAdmin && topic?.general && (
        <label className="flex min-h-11 items-center gap-2">
          <input type="checkbox" checked={general} onChange={(e) => setGeneral(e.target.checked)} className="size-5" />
          General set (every host can play it)
        </label>
      )}
      <p role="alert" className="text-red-700 empty:hidden">{error}</p>
      <p role="status" className="font-bold empty:hidden">{created && `Created ${created}.`}</p>
      <button type="submit" disabled={busy} className="min-h-11 rounded-lg bg-accent px-4 font-black disabled:opacity-50">Create set</button>
    </form>
  );
}
