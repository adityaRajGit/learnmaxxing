"use client";

import { useState } from "react";
import { Avatar } from "@/components/avatar/Avatar";
import type { PlayerState } from "@/lib/game/state";

/** The top 3 and the player's own row, or everyone. */
export default function Standings({ state }: { state: PlayerState }) {
  const [all, setAll] = useState(false);
  const standings = state.standings ?? [];
  const shown = all ? standings : standings.filter((s, i) => i < 3 || s.player_id === state.you.id);
  return (
    <section className="rounded-2xl bg-white p-4 text-left text-ink">
      <h2 className="font-black">Standings</h2>
      <ol aria-label="Standings" className="mt-2 flex flex-col gap-1">
        {shown.map((s) => {
          const player = state.players.find((p) => p.id === s.player_id)!;
          const mine = s.player_id === state.you.id;
          return (
            <li key={s.player_id} className={`flex items-center gap-2 rounded-lg px-2 py-1 ${mine ? "bg-accent/40 font-black" : ""}`}>
              <span className="w-6 shrink-0 text-right tabular-nums">{s.rank}.</span>
              <Avatar code={player.avatar} label="" size={24} />
              <span className="min-w-0 flex-1 wrap-anywhere">{player.nickname}{mine && " (you)"}</span>
              <span className="tabular-nums">{s.score.toLocaleString("en")}</span>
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
