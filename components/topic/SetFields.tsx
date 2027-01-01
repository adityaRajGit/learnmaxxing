"use client";

import { useState, type Dispatch, type SetStateAction } from "react";
import { TopicPicker } from "./TopicPicker";
import type { Topic } from "@/lib/content/types";

export type NewSet = { topic?: Topic; name: string; general: boolean; /** The name that came from a file. */ fileName?: string };
export const EMPTY_SET: NewSet = { name: "", general: false };

/** The part of a request that says which set to make. */
export const newSetBody = ({ topic, name, general }: NewSet) => ({ topicId: topic?.id, name, general: general && !!topic?.general });

/** Names the set after a file, unless the host typed a name of their own. */
export function namedAfter(file: File) {
  const fileName = [...file.name.replace(/\.[^.]*$/, "")].slice(0, 100).join("");
  return (set: NewSet): NewSet => (set.name && set.name !== set.fileName ? set : { ...set, name: fileName, fileName });
}

type Props = { initialTopics: Topic[]; isAdmin: boolean; value: NewSet; onChange: Dispatch<SetStateAction<NewSet>> };

/** Where a new set goes and what it is called. */
export function SetFields({ initialTopics, isAdmin, value: { topic, name, general }, onChange }: Props) {
  const [topics, setTopics] = useState(initialTopics);
  const change = (part: Partial<NewSet>) => onChange((set) => ({ ...set, ...part }));
  return (
    <>
      <TopicPicker
        topics={topics}
        value={topic?.id ?? ""}
        onChange={(t) => change({ topic: t })}
        onCreated={(t) => setTopics((list) => [...list, t].sort((a, b) => a.name.localeCompare(b.name)))}
        isAdmin={isAdmin}
      />
      <label className="flex flex-col gap-1">
        Set name
        <input required value={name} onChange={(e) => change({ name: e.target.value })} className="w-full rounded-lg border-2 border-ink/30 bg-white px-3 py-2" />
      </label>
      {isAdmin && topic?.general && (
        <label className="flex min-h-11 items-center gap-2">
          <input type="checkbox" checked={general} onChange={(e) => change({ general: e.target.checked })} className="size-5" />
          General set (every host can play it)
        </label>
      )}
    </>
  );
}
