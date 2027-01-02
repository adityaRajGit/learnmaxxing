import Link from "next/link";
import { ArrowRight } from "@phosphor-icons/react/dist/ssr";
import { Avatar } from "@/components/avatar/Avatar";
import { TopicIcon } from "@/components/topic/TopicIcon";
import type { RecentGame } from "@/lib/game/recent";
import { LocalDate } from "./LocalDate";

function Ending({ game: { status, winners } }: { game: RecentGame }) {
  if (status === "lobby") return <>In the lobby</>;
  if (status !== "finished") return <>Playing now</>;
  if (winners.length === 0) return <>No winner</>;
  return (
    <span className="flex items-center gap-1.5">
      <span className="shrink-0"><Avatar code={winners[0].avatar} label="" size={28} /></span>
      <span className="wrap-anywhere">{winners.length === 1 ? "Winner" : "Winners"}: {winners.map((w) => w.nickname).join(", ")}</span>
    </span>
  );
}

export function RecentGames({ games }: { games: RecentGame[] }) {
  if (games.length === 0) return null;
  return (
    <section aria-labelledby="recent-games">
      <h2 id="recent-games" className="title text-3xl">Recent games</h2>
      <ul className="mt-4 flex flex-col gap-4">
        {games.map((game) => (
          <li key={game.code}>
            <Link href={`/play/${game.code}`} className="card press flex items-center gap-3 px-4 py-3 [--lift:4px]">
              <TopicIcon icon={game.topic_icon ?? "book"} size={30} />
              <span className="min-w-0 flex-1">
                <span className="block text-lg font-bold wrap-anywhere">{game.topic_name ?? "Deleted topic"}</span>
                <span className="block text-sm"><span className="font-bold tracking-wider">{game.code}</span> · <LocalDate iso={game.played_at} /></span>
                <span className="block text-sm"><Ending game={game} /></span>
              </span>
              <ArrowRight weight="bold" size={20} aria-hidden className="shrink-0" />
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
