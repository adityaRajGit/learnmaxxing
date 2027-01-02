import Link from "next/link";
import { Plus, Sparkle, UploadSimple } from "@phosphor-icons/react/dist/ssr";
import { HostHeader } from "@/components/HostHeader";
import { TopicIcon } from "@/components/topic/TopicIcon";
import { Tabs } from "@/components/ui/Tabs";
import { pageHost } from "@/lib/api/host-route";
import { getDashboard } from "@/lib/content/dashboard";
import { getRecentGames } from "@/lib/game/recent";
import { getImports } from "@/lib/import/runs";
import { AI_IMPORTS_PER_USER } from "@/lib/import/rules";
import { RecentGames } from "./RecentGames";
import { RecentImports } from "./RecentImports";
import { TopicCard } from "./TopicCard";

const SHEETS = ["bg-answer-b", "bg-answer-a", "bg-answer-d", "bg-answer-c"];

export default async function Dashboard() {
  const host = await pageHost();
  const [topics, games, { runs, left }] = await Promise.all([getDashboard(host), getRecentGames(host.user.id), getImports(host)]);
  const own = topics.find((t) => t.sets.some((s) => !s.general));
  const hasRecent = games.length > 0 || runs.length > 0;
  return (
    <main className="page flex flex-col gap-6 lg:gap-8">
      <HostHeader user={host.user} current="dashboard" />
      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-4">
        <h1 className="title text-5xl lg:text-6xl">Topics</h1>
        <div className="flex flex-wrap items-center gap-3 sm:gap-4">
          <Link href="/sets/import/document" className="btn max-sm:btn-sm"><Sparkle weight="fill" size={20} aria-hidden /> Import document</Link>
          <Link href="/sets/import" className="btn max-sm:btn-sm"><UploadSimple weight="fill" size={20} aria-hidden /> Import CSV</Link>
          <Link href="/sets/new" className="btn bg-pop max-sm:btn-sm"><Plus weight="bold" size={20} aria-hidden /> New set</Link>
        </div>
        {left !== null && <p className="-mt-2 w-full text-sm sm:text-right">AI imports left: {left} of {AI_IMPORTS_PER_USER}</p>}
      </div>
      <div className={`grid items-start gap-8 ${hasRecent ? "lg:grid-cols-[minmax(0,1fr)_21rem]" : ""}`}>
        <div className="flex min-w-0 flex-col gap-8">
          {!own && (
            <section className="card p-6 [--lift:8px]">
              <p className="title text-2xl">No sets of your own yet.</p>
              <p className="mt-2">Press New set to type questions, Import document to have AI write them from your notes, or Import CSV to bring in a spreadsheet.</p>
            </section>
          )}
          {topics.length > 0 && (
            <Tabs
              label="Topics"
              param="topic"
              initial={own?.id}
              tabs={topics.map((topic, i) => {
                const colour = SHEETS[i % SHEETS.length];
                return { id: topic.id, title: topic.name, icon: <TopicIcon icon={topic.icon} />, colour, content: <TopicCard topic={topic} isAdmin={host.isAdmin} colour={colour} /> };
              })}
            />
          )}
        </div>
        {hasRecent && (
          <div className="flex flex-col gap-8">
            <RecentImports runs={runs} />
            <RecentGames games={games} />
          </div>
        )}
      </div>
    </main>
  );
}
