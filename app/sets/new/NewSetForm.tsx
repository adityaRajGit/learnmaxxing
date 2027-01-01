"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { EMPTY_SET, newSetBody, SetFields } from "@/components/topic/SetFields";
import { callApi } from "@/lib/api/client";
import type { QuestionSet, Topic } from "@/lib/content/types";

export default function NewSetForm({ initialTopics, isAdmin }: { initialTopics: Topic[]; isAdmin: boolean }) {
  const router = useRouter();
  const [set, setSet] = useState(EMPTY_SET);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function create(ev: React.FormEvent) {
    ev.preventDefault();
    setBusy(true);
    setError("");
    const res = await callApi<{ set: QuestionSet }>("POST", "/api/sets", newSetBody(set));
    if (res.data) return router.push(`/sets/${res.data.set.id}`);
    setBusy(false);
    setError(res.error);
  }

  return (
    <form onSubmit={create} className="flex flex-col gap-4">
      <SetFields initialTopics={initialTopics} isAdmin={isAdmin} value={set} onChange={setSet} />
      <p role="alert" className="text-red-700 empty:hidden">{error}</p>
      <button type="submit" disabled={busy} className="min-h-11 rounded-lg bg-accent px-4 font-black disabled:opacity-50">Create set</button>
    </form>
  );
}
