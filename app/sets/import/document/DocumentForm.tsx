"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { RunMessage } from "@/components/import/RunMessage";
import { useRun } from "@/components/import/useRun";
import { EMPTY_SET, namedAfter, newSetBody, SetFields } from "@/components/topic/SetFields";
import { callApi, type ApiResult } from "@/lib/api/client";
import type { Topic } from "@/lib/content/types";
import { AI_IMPORTS_PER_USER, COUNT, DIFFICULTIES, FILE_TYPES, fileProblem, fileTypeOf, INSTRUCTIONS_MAX, type ImportRun } from "@/lib/import/rules";
import { createClient } from "@/lib/supabase/client";

const FIELD = "w-full min-w-0 rounded-lg border-2 border-ink/30 bg-white px-3 py-2";
const LINK = "inline-flex min-h-11 items-center justify-center rounded-lg bg-accent px-4 font-black";
const focus = (el: HTMLElement | null) => el?.focus();

async function startImport(file: File, body: object): Promise<ApiResult<{ run: ImportRun }>> {
  const made = await callApi<{ id: string; path: string }>("POST", "/api/documents", { ...body, filename: file.name, size: file.size });
  if (!made.data) return made;
  // Not every computer knows what a .docx is, so the type comes from the name.
  const upload = new Blob([file], { type: FILE_TYPES[fileTypeOf(file.name)!].mime });
  // Without its file the run fails as soon as it starts, with the right message, and takes its empty set with it.
  await createClient().storage.from("documents").upload(made.data.path, upload);
  return callApi("POST", `/api/documents/${made.data.id}/generate`, {});
}

/** `left` is how many imports the host has left, or null for an admin, who has no limit. */
export function DocumentForm({ initialTopics, isAdmin, left }: { initialTopics: Topic[]; isAdmin: boolean; left: number | null }) {
  const router = useRouter();
  const [file, setFile] = useState<File>();
  const [set, setSet] = useState(EMPTY_SET);
  const [settings, setSettings] = useState({ count: String(COUNT.default), difficulty: "medium", instructions: "" });
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");
  const [run, setRun] = useRun(null, () => router.refresh()); // for the number of imports left
  const busy = uploading || run?.status === "generating";

  function choose(next: File | undefined) {
    const problem = next && fileProblem(next.name, next.size);
    setError(problem ?? "");
    setRun(null);
    setFile(problem ? undefined : next);
    if (next && !problem) setSet(namedAfter(next));
  }

  async function submit(ev: React.FormEvent) {
    ev.preventDefault();
    if (!file || busy) return;
    setError("");
    setRun(null);
    setUploading(true);
    const res = await startImport(file, { ...newSetBody(set), ...settings, count: Number(settings.count) });
    setUploading(false);
    if (res.data) setRun(res.data.run);
    else setError(res.error);
  }

  if (run?.status === "done") {
    return (
      <section aria-labelledby="done" className="flex flex-col gap-3">
        <h2 id="done" ref={focus} tabIndex={-1} className="text-xl font-black outline-none">Your questions are ready</h2>
        <p className="wrap-anywhere">{run.set?.name ?? "Deleted set"}: <RunMessage run={run} /></p>
        {run.set && <Link href={`/sets/${run.set.id}?show=drafts`} className={LINK}>Review the drafts</Link>}
      </section>
    );
  }

  const problem = run?.status === "failed" ? <RunMessage run={run} /> : error;
  const usedUp = left === 0 && !busy;
  return (
    <form onSubmit={submit} className="flex flex-col gap-4">
      {left !== null && <p className="font-bold">AI imports left: {left} of {AI_IMPORTS_PER_USER}</p>}
      {usedUp && <p>You&apos;ve used all {AI_IMPORTS_PER_USER} AI imports. You can still <Link href="/sets/new" className="font-bold underline">type questions</Link> or <Link href="/sets/import" className="font-bold underline">import a CSV file</Link>.</p>}
      <fieldset disabled={busy || usedUp} className="flex min-w-0 flex-col gap-4 disabled:opacity-60">
        <div className="flex flex-col gap-1">
          <label htmlFor="document">PDF, DOCX or TXT file</label>
          <input
            id="document"
            type="file"
            accept=".pdf,.docx,.txt"
            required
            aria-describedby="document-hint"
            // Clearing first lets a host fix the file and choose the same one again.
            onClick={(e) => { e.currentTarget.value = ""; choose(undefined); }}
            onChange={(e) => choose(e.target.files?.[0])}
            className="w-full min-w-0 rounded-lg border-2 border-ink/30 bg-white p-2 file:mr-3 file:min-h-9 file:rounded-md file:bg-ink/10 file:px-3 file:font-bold"
          />
          <p id="document-hint" className="text-sm">Up to about 40 PDF pages or 150 pages of text. Slides? Save them as PDF first. The file goes to Claude, an AI service, and we delete our copy afterwards.</p>
        </div>
        <SetFields initialTopics={initialTopics} isAdmin={isAdmin} value={set} onChange={setSet} />
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="flex flex-col gap-1">
            Questions ({COUNT.min} to {COUNT.max})
            <input type="number" inputMode="numeric" required min={COUNT.min} max={COUNT.max} value={settings.count} onChange={(e) => setSettings({ ...settings, count: e.target.value })} className={FIELD} />
          </label>
          <label className="flex flex-col gap-1">
            Difficulty
            <select value={settings.difficulty} onChange={(e) => setSettings({ ...settings, difficulty: e.target.value })} className={`${FIELD} capitalize`}>
              {DIFFICULTIES.map((d) => <option key={d}>{d}</option>)}
            </select>
          </label>
        </div>
        <label className="flex flex-col gap-1">
          Instructions (optional)
          <textarea rows={2} maxLength={INSTRUCTIONS_MAX} placeholder="For example: focus on electrochemistry" value={settings.instructions} onChange={(e) => setSettings({ ...settings, instructions: e.target.value })} className={FIELD} />
        </label>
        <button type="submit" className={LINK}>Generate questions</button>
      </fieldset>
      <p role="alert" className="font-bold text-red-700 empty:hidden">{problem}</p>
      <p role="status" className="font-bold empty:hidden">
        {uploading && "Uploading… Keep this page open."}
        {run?.status === "generating" && <><RunMessage run={run} /> You can leave this page. Your dashboard shows when they are ready.</>}
      </p>
    </form>
  );
}
