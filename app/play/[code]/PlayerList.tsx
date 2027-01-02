import { Sticker } from "@/components/ui/Sticker";
import type { PlayerState } from "@/lib/game/state";

type Player = PlayerState["players"][number];

/** Everyone in the lobby as stickers. The more players, the smaller, so a whole class fits a screen. */
export default function PlayerList({ state: { players, you }, online, action }: {
  state: PlayerState; online: string[] | null; action?: (player: Player) => React.ReactNode;
}) {
  const [size, column, text] = players.length <= 12 ? [88, "8.5rem", ""] : players.length <= 24 ? [72, "7.5rem", "text-sm"] : [56, "6.25rem", "text-sm"];
  return (
    <section>
      <h2 className="title text-3xl">Players ({players.length})</h2>
      <ul aria-label="Players" className="mt-5 grid gap-x-2 gap-y-6" style={{ gridTemplateColumns: `repeat(auto-fill, minmax(min(${column}, 30%), 1fr))` }}>
        {players.map((p, i) => {
          const labels = [p.is_host && "host", p.id === you.id && "you"].filter(Boolean).join(", ");
          const away = online !== null && !online.includes(p.id);
          return (
            <li key={p.id} className="relative flex min-w-0 flex-col items-center gap-2 motion-safe:animate-pop-in" style={{ animationDelay: `${Math.min(i, 20) * 30}ms` }}>
              <Sticker code={p.avatar} size={size} turn={i} className={away ? "opacity-50 grayscale" : ""} />
              <p className={`max-w-full rounded-lg border-3 border-ink px-2 py-0.5 text-center font-bold wrap-anywhere ${text} ${p.id === you.id ? "bg-accent" : "bg-white"}`}>
                {p.nickname}{labels && <span className="font-medium"> ({labels})</span>}
              </p>
              {online && <p className={away ? "-mt-1 text-sm" : "sr-only"}>{away ? "offline" : "online"}</p>}
              {action?.(p)}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
