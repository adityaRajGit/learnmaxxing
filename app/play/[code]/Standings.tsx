"use client";

import { useState } from "react";
import { Avatar } from "@/components/avatar/Avatar";
import type { PlayerState, Standing } from "@/lib/game/state";

function RankChange({ places }: { places: number }) {
  if (places === 0) return <span><span aria-hidden>–</span><span className="sr-only">no change</span></span>;
  const up = places > 0;
  return (
    <span className={up ? "text-green-800" : "text-red-700"}>
      <span aria-hidden>{up ? "▲" : "▼"} {Math.abs(places)}</span>
      <span className="sr-only">{up ? "up" : "down"} {Math.abs(places)}</span>
    </span>
  );
}

/** How many rows lower (or higher, if negative) each player was before this question. */
function rowsMoved(standings: Standing[], players: PlayerState["players"]): Map<string, number> {
  const joined = (id: string) => players.findIndex((p) => p.id === id);
  const before = (s: Standing) => s.rank + (s.rank_change ?? 0);
  const old = [...standings].sort((a, b) => before(a) - before(b) || joined(a.player_id) - joined(b.player_id));
  return new Map(standings.map((s, i) => [s.player_id, old.indexOf(s) - i]));
}

/** The top 3 and the player's own row, or everyone. At the reveal, rows slide from their old place. */
export default function Standings({ state }: { state: PlayerState }) {
  const [all, setAll] = useState(false);
  const standings = state.standings ?? [];
  const shown = all ? standings : standings.filter((s, i) => i < 3 || s.player_id === state.you.id);
  const revealed = state.status === "reveal";
  const moved = rowsMoved(standings, state.players);
  return (
    <section className="rounded-2xl bg-white p-4 text-left text-ink">
      <h2 className="font-black">Standings</h2>
      <ol aria-label="Standings" className="mt-2 flex flex-col gap-1">
        {shown.map((s, i) => {
          const player = state.players.find((p) => p.id === s.player_id)!;
          const mine = s.player_id === state.you.id;
          // Stays inside the list, even when the old place isn't shown.
          const from = Math.max(-i, Math.min(shown.length - 1 - i, moved.get(s.player_id)!));
          return (
            <li
              key={s.player_id}
              style={{ "--rows": from } as React.CSSProperties}
              className={`flex items-center gap-2 rounded-lg px-2 py-1 ${mine ? "bg-accent/40 font-black" : ""} ${revealed && from !== 0 ? "motion-safe:animate-slide-rank" : ""}`}
            >
              <span className="w-6 shrink-0 text-right tabular-nums">{s.rank}.</span>
              <Avatar code={player.avatar} label="" size={24} />
              <span className="min-w-0 flex-1 wrap-anywhere">{player.nickname}{mine && " (you)"}</span>
              {s.rank_change !== undefined && <span className="w-9 shrink-0 text-right text-sm font-bold tabular-nums"><RankChange places={s.rank_change} /></span>}
              <span className="min-w-12 text-right tabular-nums">{s.score.toLocaleString("en")}</span>
            </li>
          );
        })}
      </ol>
      {(all || shown.length < standings.length) && (
        <button type="button" aria-expanded={all} onClick={() => setAll(!all)} className="mt-1 min-h-11 font-bold underline">
          {all ? "Show fewer" : `Show all ${standings.length}`}
        </button>
      )}
    </section>
  );
}
