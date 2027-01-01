import Link from "next/link";
import { CaretRight } from "@phosphor-icons/react/dist/ssr";
import { Avatar } from "@/components/avatar/Avatar";
import { TopicIcon } from "@/components/topic/TopicIcon";
import type { RecentGame } from "@/lib/game/recent";
import { LocalDate } from "./LocalDate";

function Ending({ game: { status, winners } }: { game: RecentGame }) {
  if (status === "lobby") return <>In the lobby</>;
  if (status !== "finished") return <>Playing now</>;
  if (winners.length === 0) return <>No winner</>;
  return (
    <span className="flex items-center gap-1">
      <span className="shrink-0"><Avatar code={winners[0].avatar} label="" size={24} /></span>
      <span className="wrap-anywhere">{winners.length === 1 ? "Winner" : "Winners"}: {winners.map((w) => w.nickname).join(", ")}</span>
    </span>
  );
}

export function RecentGames({ games }: { games: RecentGame[] }) {
  if (games.length === 0) return null;
  return (
    <section aria-labelledby="recent-games" className="rounded-2xl bg-white p-6 text-ink">
      <h2 id="recent-games" className="text-xl font-black">Recent games</h2>
      <ul className="mt-2 flex flex-col divide-y-2 divide-ink/10">
        {games.map((game) => (
          <li key={game.code}>
            <Link href={`/play/${game.code}`} className="flex items-center gap-3 py-3">
              <TopicIcon icon={game.topic_icon ?? "book"} size={28} />
              <span className="min-w-0 flex-1">
                <span className="block font-bold underline wrap-anywhere">{game.topic_name ?? "Deleted topic"}</span>
                <span className="block text-sm"><span className="font-bold tracking-wider">{game.code}</span> · <LocalDate iso={game.played_at} /></span>
                <span className="block text-sm"><Ending game={game} /></span>
              </span>
              <CaretRight weight="bold" aria-hidden className="shrink-0" />
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
