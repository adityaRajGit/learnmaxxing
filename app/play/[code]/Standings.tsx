"use client";

import { useState } from "react";
import { Avatar } from "@/components/avatar/Avatar";
import type { PlayerState, Standing } from "@/lib/game/state";

function RankChange({ places }: { places: number }) {
  if (places === 0) return <span className="sr-only">no change</span>;
  const up = places > 0;
  return (
    <span className={`tag absolute -top-3 -right-1.5 px-1.5 py-0 tabular-nums ${up ? "bg-answer-b" : "bg-answer-a"}`}>
      <span aria-hidden>{up ? "▲" : "▼"} {Math.abs(places)}</span>
      <span className="sr-only">{up ? "up" : "down"} {Math.abs(places)}</span>
    </span>
  );
}

/** How many places further back (or ahead, if negative) each player was before this question. */
function placesMoved(standings: Standing[], players: PlayerState["players"]): Map<string, number> {
  const joined = (id: string) => players.findIndex((p) => p.id === id);
  const before = (s: Standing) => s.rank + (s.rank_change ?? 0);
  const old = [...standings].sort((a, b) => before(a) - before(b) || joined(a.player_id) - joined(b.player_id));
  return new Map(standings.map((s, i) => [s.player_id, old.indexOf(s) - i]));
}

/** The best players and you in a row: 4 on a phone, 8 on a computer. Or everyone. At the reveal, they slide from their old place. */
export default function Standings({ state }: { state: PlayerState }) {
  const [all, setAll] = useState(false);
  const standings = state.standings ?? [];
  const best = (count: number) => standings.filter((s, i) => i < count || s.player_id === state.you.id);
  const [phone, computer] = [best(3), best(7)];
  const revealed = state.status === "reveal" && !all;
  const moved = placesMoved(standings, state.players);
  // Stays inside the row, even when the old place isn't shown.
  const from = (row: Standing[], s: Standing) => {
    const i = row.indexOf(s);
    return i < 0 ? 0 : Math.max(-i, Math.min(row.length - 1 - i, moved.get(s.player_id)!));
  };
  return (
    <section className="flex min-w-0 flex-col gap-x-4 gap-y-2 lg:flex-row lg:items-center">
      <h2 className="title text-xl lg:sr-only">Standings</h2>
      <ol aria-label="Standings" className={`grid min-w-0 flex-1 gap-2.5 pt-1.5 ${all ? "grid-cols-[repeat(auto-fill,minmax(5.5rem,1fr))] gap-y-4" : "auto-cols-[minmax(0,1fr)] grid-flow-col lg:auto-cols-[minmax(0,12rem)] 2xl:auto-cols-[minmax(0,14rem)]"}`}>
        {(all ? standings : computer).map((s) => {
          const player = state.players.find((p) => p.id === s.player_id)!;
          const mine = s.player_id === state.you.id;
          const places = { "--phone": from(phone, s), "--computer": from(computer, s) };
          return (
            <li
              key={s.player_id}
              style={places as React.CSSProperties}
              className={`relative min-w-0 flex-col items-center rounded-xl border-3 border-ink px-1.5 py-1.5 text-center text-sm lg:text-base lg:leading-tight ${mine ? "bg-accent" : "bg-white"} ${all || phone.includes(s) ? "flex" : "hidden lg:flex"} ${
                revealed && (places["--phone"] || places["--computer"]) ? "[--places:var(--phone)] motion-safe:animate-slide-rank lg:[--places:var(--computer)]" : ""}`}
            >
              <span className="flex items-center gap-1">
                <span className="title text-xl lg:text-2xl">{s.rank}.</span>
                <Avatar code={player.avatar} label="" size={34} />
              </span>
              <span className="max-w-full truncate font-bold" title={player.nickname}>{mine ? "You" : player.nickname}</span>
              {s.rank_change !== undefined && <RankChange places={s.rank_change} />}
              <span className="tabular-nums">{s.score.toLocaleString("en")}</span>
            </li>
          );
        })}
      </ol>
      {(all || phone.length < standings.length) && (
        <button type="button" aria-expanded={all} onClick={() => setAll(!all)} className={`btn btn-sm self-start lg:self-center ${all || computer.length < standings.length ? "" : "lg:hidden"}`}>
          {all ? "Show fewer" : `Show all ${standings.length}`}
        </button>
      )}
    </section>
  );
}
