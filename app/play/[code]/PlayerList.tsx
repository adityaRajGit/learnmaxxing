import { Avatar } from "@/components/avatar/Avatar";
import type { PlayerState } from "@/lib/game/state";

type Player = PlayerState["players"][number];

export default function PlayerList({ state, online, action }: {
  state: PlayerState; online: string[] | null; action?: (player: Player) => React.ReactNode;
}) {
  return (
    <section className="text-left">
      <h2 className="text-lg font-black">Players ({state.players.length})</h2>
      <ul aria-label="Players" className="mt-2 flex flex-col gap-2">
        {state.players.map((p) => {
          const labels = [p.is_host && "host", p.id === state.you.id && "you"].filter(Boolean).join(", ");
          const isOnline = online?.includes(p.id);
          return (
            <li key={p.id} className="flex items-center gap-2">
              <Avatar code={p.avatar} label="" size={40} />
              <div className="min-w-0 flex-1">
                <p className="font-bold wrap-anywhere">{p.nickname}{labels && <span className="font-normal"> ({labels})</span>}</p>
                {online && <p className={`text-sm ${isOnline ? "text-green-800" : ""}`}><span aria-hidden>{isOnline ? "●" : "○"}</span> {isOnline ? "online" : "offline"}</p>}
              </div>
              {action?.(p)}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
