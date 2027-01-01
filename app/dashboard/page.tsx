import Link from "next/link";
import { Plus, UploadSimple } from "@phosphor-icons/react/dist/ssr";
import { HostHeader } from "@/components/HostHeader";
import { pageHost } from "@/lib/api/host-route";
import { getDashboard } from "@/lib/content/dashboard";
import { getRecentGames } from "@/lib/game/recent";
import { RecentGames } from "./RecentGames";
import { TopicCard } from "./TopicCard";

export default async function Dashboard() {
  const host = await pageHost();
  const [topics, games] = await Promise.all([getDashboard(host), getRecentGames(host.user.id)]);
  const hasOwnSets = topics.some((t) => t.sets.some((s) => !s.general));
  return (
    <main className="mx-auto flex max-w-xl flex-col gap-6 p-6">
      <HostHeader user={host.user} current="dashboard" />
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-black">Topics</h1>
        <div className="flex flex-wrap gap-2">
          <Link href="/sets/import" className="inline-flex min-h-11 items-center gap-1 rounded-lg bg-white px-4 font-bold text-ink">
            <UploadSimple weight="fill" aria-hidden /> Import CSV
          </Link>
          <Link href="/sets/new" className="inline-flex min-h-11 items-center gap-1 rounded-lg bg-accent px-4 font-black text-ink">
            <Plus weight="fill" aria-hidden /> New set
          </Link>
        </div>
      </div>
      {!hasOwnSets && (
        <section className="rounded-2xl bg-white p-6 text-ink">
          <p className="font-bold">No sets of your own yet.</p>
          <p>Press New set to type questions, or Import CSV to bring in a spreadsheet.</p>
        </section>
      )}
      {topics.map((topic) => <TopicCard key={topic.id} topic={topic} isAdmin={host.isAdmin} />)}
      <RecentGames games={games} />
    </main>
  );
}
