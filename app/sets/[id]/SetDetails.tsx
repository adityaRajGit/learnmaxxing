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
    <section aria-label="Set details" className="flex flex-col gap-5 lg:sticky lg:top-5">
      <div className="flex flex-col items-start gap-4">
        <div className="min-w-0">
          <h1 className="title text-4xl wrap-anywhere lg:text-5xl">{set.name}</h1>
          <p className="mt-2 flex items-center gap-2 lg:text-lg">
            <TopicIcon icon={topic?.icon ?? DEFAULT_ICON} size={24} />
            <span className="wrap-anywhere">{topic?.name}{set.general && " · General set"}</span>
          </p>
        </div>
        <button type="button" aria-expanded={open} onClick={toggle} className="btn">
          {open ? "Close" : "Set details"}
        </button>
      </div>
      {open && (
        <form onSubmit={save} className="card flex flex-col gap-5 p-4 sm:p-6">
          <label className="flex flex-col gap-1.5 font-bold">
            Set name
            <input required value={name} onChange={(e) => setName(e.target.value)} className="field" />
          </label>
          <TopicPicker
            topics={set.general ? topics.filter((t) => t.general) : topics}
            value={topicId}
            onChange={(t) => setTopicId(t?.id ?? "")}
            onCreated={(t) => setTopics((list) => [...list, t].sort((a, b) => a.name.localeCompare(b.name)))}
            isAdmin={isAdmin}
          />
          <p role="alert" className="alert">{error}</p>
          <div className="flex flex-wrap items-center gap-4">
            <button type="submit" disabled={busy} className="btn bg-accent">Save details</button>
            {!confirming && (
              <button type="button" onClick={() => setConfirming(true)} className="link min-h-11 cursor-pointer text-bad">Delete set</button>
            )}
          </div>
          {confirming && (
            <div role="group" aria-label="Delete this set?" className="flex flex-col gap-3 rounded-xl border-3 border-bad p-4">
              <p>Delete <strong className="wrap-anywhere">{set.name}</strong> and all its questions? This can&apos;t be undone.</p>
              <div className="flex flex-wrap items-center gap-4">
                <button type="button" disabled={busy} onClick={remove} className="btn bg-bad text-white disabled:text-ink">Delete set and questions</button>
                <button type="button" autoFocus onClick={() => setConfirming(false)} className="btn">Keep it</button>
              </div>
            </div>
          )}
        </form>
      )}
    </section>
  );
}
