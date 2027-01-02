import { notFound } from "next/navigation";
import { HostHeader } from "@/components/HostHeader";
import { ApiError } from "@/lib/api/errors";
import { pageHost, type HostContext } from "@/lib/api/host-route";
import { listQuestions } from "@/lib/content/questions";
import { findEditableSet } from "@/lib/content/sets";
import { listTopics } from "@/lib/content/topics";
import { getSetRun } from "@/lib/import/runs";
import { SetDetails } from "./SetDetails";
import { SetEditor } from "./SetEditor";

export const metadata = { title: "Edit set - Learnmaxxing" };

async function load(host: HostContext, id: string) {
  try {
    const run = await getSetRun(host, id);
    const { set } = await findEditableSet(host, id);
    const [questions, topics] = await Promise.all([listQuestions(host, id), listTopics(host)]);
    return { set, questions, topics, run };
  } catch (e) {
    if (e instanceof ApiError && e.status === 404) notFound();
    throw e;
  }
}

export default async function SetPage({ params, searchParams }: PageProps<"/sets/[id]">) {
  const host = await pageHost();
  const { set, questions, topics, run } = await load(host, (await params).id);
  return (
    <main className="page flex flex-col gap-6 lg:gap-8">
      <HostHeader user={host.user} />
      <div className="grid items-start gap-8 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
        <SetDetails initialSet={set} initialTopics={topics} isAdmin={host.isAdmin} />
        <SetEditor setId={set.id} initialQuestions={questions} initialRun={run} showDrafts={(await searchParams).show === "drafts"} />
      </div>
    </main>
  );
}
