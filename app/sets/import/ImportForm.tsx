"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { TopicPicker } from "@/components/topic/TopicPicker";
import { callApi } from "@/lib/api/client";
import type { CsvPreview } from "@/lib/content/csv-import";
import { LETTERS } from "@/lib/content/question-rules";
import type { Topic } from "@/lib/content/types";

const MAX_BYTES = 1024 * 1024;

export default function ImportForm({ initialTopics, isAdmin }: { initialTopics: Topic[]; isAdmin: boolean }) {
  const router = useRouter();
  const [topics, setTopics] = useState(initialTopics);
  const [topic, setTopic] = useState<Topic>();
  const [file, setFile] = useState<File>();
  const [name, setName] = useState("");
  const [named, setNamed] = useState(false); // the host typed a name, so a new file must not replace it
  const [general, setGeneral] = useState(false);
  const [checked, setChecked] = useState<{ csv: string; preview: CsvPreview }>();
  const [error, setError] = useState<{ message: string; details?: string[] }>();
  const [busy, setBusy] = useState(false);

  function choose(next: File | undefined) {
    setFile(next);
    setChecked(undefined);
    setError(undefined);
    if (next && !named) setName([...next.name.replace(/\.[^.]*$/, "")].slice(0, 100).join(""));
  }

  async function check() {
    if (!file) return;
    if (file.size > MAX_BYTES) return setError({ message: "The file is bigger than 1 MB." });
    let csv: string;
    try {
      csv = new TextDecoder("utf-8", { fatal: true }).decode(await file.arrayBuffer());
    } catch (e) {
      return setError({
        message: e instanceof TypeError
          ? "The file isn't UTF-8 text. In your spreadsheet app, save it as CSV (UTF-8)."
          : "The file changed since you chose it. Choose it again.",
      });
    }
    const res = await callApi<CsvPreview>("POST", "/api/csv/preview", { csv });
    if (res.data) setChecked({ csv, preview: res.data });
    else setError({ message: res.error, details: res.details });
  }

  async function create(csv: string) {
    const res = await callApi<{ setId: string }>("POST", "/api/csv/import", {
      csv, topicId: topic?.id, name, general: general && !!topic?.general,
    });
    if (res.data) router.push(`/sets/${res.data.setId}`);
    else setError({ message: res.error, details: res.details });
    return !!res.data;
  }

  async function submit(ev: React.FormEvent) {
    ev.preventDefault();
    if (busy) return;
    setBusy(true);
    setError(undefined);
    const leaving = checked ? await create(checked.csv) : (await check(), false);
    if (!leaving) setBusy(false);
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-4">
      <label className="flex flex-col gap-1">
        CSV file
        <input
          type="file"
          accept=".csv,text/csv"
          required
          // Clearing first lets a host fix the file and choose the same one again.
          onClick={(e) => { e.currentTarget.value = ""; choose(undefined); }}
          onChange={(e) => choose(e.target.files?.[0])}
          className="w-full min-w-0 rounded-lg border-2 border-ink/30 bg-white p-2 file:mr-3 file:min-h-9 file:rounded-md file:bg-ink/10 file:px-3 file:font-bold"
        />
      </label>
      <TopicPicker
        topics={topics}
        value={topic?.id ?? ""}
        onChange={setTopic}
        onCreated={(t) => setTopics((list) => [...list, t].sort((a, b) => a.name.localeCompare(b.name)))}
        isAdmin={isAdmin}
      />
      <label className="flex flex-col gap-1">
        Set name
        <input required value={name} onChange={(e) => { setName(e.target.value); setNamed(e.target.value !== ""); }} className="w-full rounded-lg border-2 border-ink/30 bg-white px-3 py-2" />
      </label>
      {isAdmin && topic?.general && (
        <label className="flex min-h-11 items-center gap-2">
          <input type="checkbox" checked={general} onChange={(e) => setGeneral(e.target.checked)} className="size-5" />
          General set (every host can play it)
        </label>
      )}
      <div role="alert" className="flex flex-col gap-2 text-red-700 empty:hidden">
        {error && <p className="font-bold">{error.message}</p>}
        {error?.details && (
          <ul className="max-h-64 list-disc overflow-y-auto pl-5 wrap-anywhere">{error.details.map((d, i) => <li key={i}>{d}</li>)}</ul>
        )}
      </div>
      {checked && <Preview preview={checked.preview} />}
      <button type="submit" disabled={busy} className="min-h-11 rounded-lg bg-accent px-4 font-black disabled:opacity-50">
        {checked ? "Create set" : "Check file"}
      </button>
    </form>
  );
}

function Preview({ preview: { count, sample } }: { preview: CsvPreview }) {
  return (
    <section aria-label="Preview" className="rounded-xl border-2 border-ink/20 p-4">
      <p role="status" className="font-black">{count === 1 ? "1 question" : `${count} questions`} ready to import.</p>
      {count > sample.length && <p className="text-sm">Showing the first {sample.length}.</p>}
      <ol className="mt-2 flex list-decimal flex-col gap-3 pl-5">
        {sample.map((q, i) => (
          <li key={i} className="wrap-anywhere">
            <p className="font-bold whitespace-pre-line">{q.text}</p>
            <ul className="text-sm">
              {q.options.map((option, j) => (
                <li key={j} className={j === q.correctIndex ? "font-bold" : undefined}>
                  {LETTERS[j]}. {option}{j === q.correctIndex && " (correct)"}
                </li>
              ))}
            </ul>
          </li>
        ))}
      </ol>
    </section>
  );
}
