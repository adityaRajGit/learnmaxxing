"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import { flushSync } from "react-dom";
import { Plus } from "@phosphor-icons/react/dist/ssr";
import { RunMessage } from "@/components/import/RunMessage";
import { useRun } from "@/components/import/useRun";
import { callApi, type ApiResult } from "@/lib/api/client";
import type { QuestionContent } from "@/lib/content/question-rules";
import type { Question, QuestionStatus } from "@/lib/content/types";
import type { ImportRun } from "@/lib/import/rules";
import { QuestionForm } from "./QuestionForm";
import { QuestionItem } from "./QuestionItem";

const tab = "min-h-11 rounded-lg px-4 font-bold aria-pressed:bg-ink aria-pressed:text-white";

type Props = {
  setId: string;
  initialQuestions: Question[];
  /** The import that is adding questions to this set right now. */
  initialRun: ImportRun | null;
  /** Start with the drafts to review. */
  showDrafts: boolean;
};

export function SetEditor({ setId, initialQuestions, initialRun, showDrafts }: Props) {
  const [questions, setQuestions] = useState(initialQuestions);
  const [draftsOnly, setDraftsOnly] = useState(showDrafts);
  const [selected, setSelected] = useState<ReadonlySet<string>>(new Set());
  const [adding, setAdding] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  // What is on screen right now, for code that runs after a wait.
  const latest = useRef(initialQuestions);
  function show(next: Question[]) {
    latest.current = next;
    setQuestions(next);
  }

  // Requests run one at a time, in the order the host made the changes.
  const queue = useRef<Promise<unknown>>(Promise.resolve());
  function inOrder<T>(job: () => Promise<T>): Promise<T> {
    const result = queue.current.then(job);
    queue.current = result.catch(() => undefined);
    return result;
  }

  const api = `/api/sets/${setId}/questions`;

  async function reload() {
    const fresh = await callApi<{ questions: Question[] }>("GET", api);
    if (fresh.data) show(fresh.data.questions);
  }
  const [run] = useRun(initialRun, (ended) => { if (ended.status === "done") inOrder(reload); });

  /** Shows a failure and puts the list back to what the server has. */
  async function failed(res: ApiResult<unknown>): Promise<boolean> {
    if (res.error === undefined) return false;
    setMessage("");
    setError(res.error);
    await reload();
    return true;
  }
  function done(text: string) {
    setError("");
    setMessage(text);
  }

  const add = (content: QuestionContent) => inOrder(async () => {
    const res = await callApi<{ question: Question }>("POST", api, content);
    if (!res.data) return res;
    show([...latest.current, res.data.question]);
    done("Question added.");
  });

  const edit = (id: string, content: QuestionContent) => inOrder(async () => {
    const res = await callApi<{ question: Question }>("PATCH", `/api/questions/${id}`, content);
    if (!res.data) return res;
    const saved = res.data.question;
    show(latest.current.map((q) => (q.id === id ? saved : q)));
    done("Question saved.");
  });

  const remove = (id: string) => inOrder(async () => {
    if (await failed(await callApi("DELETE", `/api/questions/${id}`))) return;
    show(latest.current.filter((q) => q.id !== id));
    done("Question deleted.");
  });

  const setStatus = (ids: string[], status: QuestionStatus) => inOrder(async () => {
    if (await failed(await callApi("POST", `${api}/status`, { ids, status }))) return;
    show(latest.current.map((q) => (ids.includes(q.id) ? { ...q, status } : q)));
    setSelected(new Set());
    const count = ids.length === 1 ? "1 question" : `${ids.length} questions`;
    done(status === "published" ? `${count} published.` : `${count} changed to draft.`);
  });

  function move(id: string, step: -1 | 1) {
    const from = latest.current.findIndex((q) => q.id === id);
    const to = from + step;
    if (from < 0 || to < 0 || to >= latest.current.length) return;
    const next = [...latest.current];
    [next[from], next[to]] = [next[to], next[from]];
    flushSync(() => show(next));
    document.getElementById(`${step < 0 ? "up" : "down"}-${id}`)?.focus(); // moving the row can drop focus
    done(`Moved to position ${to + 1} of ${next.length}.`);
    inOrder(async () => failed(await callApi("POST", `${api}/order`, { ids: latest.current.map((q) => q.id) })));
  }

  const drafts = questions.filter((q) => q.status === "draft");
  const picked = drafts.filter((q) => selected.has(q.id)).map((q) => q.id);
  const visible = draftsOnly ? drafts : questions;

  return (
    <section aria-labelledby="questions-heading" className="flex flex-col gap-4 rounded-2xl bg-white p-6 text-ink">
      <h2 id="questions-heading" className="text-xl font-black">Questions</h2>
      {run && (
        <div className="rounded-xl bg-ink/5 p-4 font-bold">
          <p role="status"><RunMessage run={run} /></p>
          {run.status === "failed" && !run.set && <p className="font-normal">This set was still empty, so it is gone. <Link href="/dashboard" className="font-bold underline">Back to the dashboard</Link></p>}
        </div>
      )}
      <div role="group" aria-label="Show" className="flex flex-wrap gap-2">
        <button type="button" aria-pressed={!draftsOnly} onClick={() => setDraftsOnly(false)} className={tab}>All ({questions.length})</button>
        <button type="button" aria-pressed={draftsOnly} onClick={() => setDraftsOnly(true)} className={tab}>Drafts to review ({drafts.length})</button>
      </div>
      {draftsOnly && drafts.length > 0 && (
        <div className="flex flex-wrap gap-2">
          <button type="button" disabled={picked.length === 0} onClick={() => setStatus(picked, "published")} className="min-h-11 rounded-lg bg-accent px-4 font-black disabled:bg-ink/10 disabled:text-ink/70">Publish selected ({picked.length})</button>
          <button type="button" onClick={() => setStatus(drafts.map((q) => q.id), "published")} className="min-h-11 rounded-lg bg-ink/10 px-4 font-bold">Publish all</button>
        </div>
      )}
      <p role="alert" className="font-bold text-red-700 empty:hidden">{error}</p>
      <p role="status" className="text-sm empty:hidden">{message}</p>

      {visible.length === 0 && <p>{draftsOnly ? "No drafts to review." : "No questions yet. Add your first one."}</p>}
      <ol className="flex flex-col divide-y-2 divide-ink/10">
        {visible.map((q) => {
          const index = questions.indexOf(q);
          return (
            <li key={q.id} className="py-4">
              <QuestionItem
                question={q}
                number={index + 1}
                selection={draftsOnly ? {
                  checked: selected.has(q.id),
                  onChange: (checked) => setSelected((old) => {
                    const next = new Set(old);
                    if (checked) next.add(q.id); else next.delete(q.id);
                    return next;
                  }),
                } : undefined}
                move={draftsOnly ? undefined : { first: index === 0, last: index === questions.length - 1, by: (step) => move(q.id, step) }}
                onSave={(content) => edit(q.id, content)}
                onStatus={() => setStatus([q.id], q.status === "draft" ? "published" : "draft")}
                onDelete={() => remove(q.id)}
              />
            </li>
          );
        })}
      </ol>

      {adding ? (
        <div className="rounded-xl border-2 border-ink/20 p-4"><QuestionForm onSave={add} onCancel={() => setAdding(false)} /></div>
      ) : (
        <button type="button" onClick={() => setAdding(true)} className="inline-flex min-h-11 items-center gap-1 self-start rounded-lg bg-accent px-4 font-black">
          <Plus weight="fill" aria-hidden /> Add a question
        </button>
      )}
    </section>
  );
}
