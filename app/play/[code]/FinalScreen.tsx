import { Avatar } from "@/components/avatar/Avatar";
import { Sticker } from "@/components/ui/Sticker";
import { Tabs } from "@/components/ui/Tabs";
import type { PlayerState } from "@/lib/game/state";
import NextGame from "./NextGame";
import Review from "./Review";

const CONFETTI = ["bg-answer-a", "bg-answer-b", "bg-answer-c", "bg-answer-d", "bg-accent"];

/** Falls once. Invisible without its animation, so reduced motion shows nothing. */
function Confetti() {
  return (
    <div aria-hidden className="pointer-events-none fixed inset-0 z-20 overflow-hidden">
      {Array.from({ length: 40 }, (_, i) => (
        <span
          key={i}
          className={`absolute top-0 h-5 w-2.5 border-2 border-ink opacity-0 motion-safe:animate-confetti ${CONFETTI[i % CONFETTI.length]}`}
          style={{ left: `${(i * 37) % 100}%`, animationDelay: `${0.8 + (i % 8) * 0.15}s`, animationDuration: `${2 + (i % 5) * 0.3}s` }}
        />
      ))}
    </div>
  );
}

// First place stands in the middle.
const PLACES = ["order-2", "order-1", "order-3"];

function Podium({ state }: { state: PlayerState }) {
  return (
    <ol aria-label="Podium" className="card flex items-end justify-center gap-1 bg-accent px-2 pt-6 pb-5 [--lift:8px] lg:gap-4 lg:px-6 lg:pt-9">
      {state.standings!.slice(0, 3).map((s, i) => {
        const player = state.players.find((p) => p.id === s.player_id)!;
        const longest = Math.max(...player.nickname.split(" ").map((word) => word.length));
        return (
          <li key={s.player_id} className={`@container flex min-w-0 flex-col items-center gap-1 text-center motion-safe:animate-rise ${i === 0 ? "flex-[1.2] lg:flex-[1.5]" : "flex-1"} ${PLACES[i]}`} style={{ animationDelay: `${(2 - i) * 0.3}s` }}>
            <Sticker code={player.avatar} turn={i} className={`w-full ${i === 0 ? "max-w-44" : "max-w-24"}`} />
            <span className={`title mt-1 ${i === 0 ? "text-5xl" : "text-3xl"}`}>{s.rank}</span>
            {/* Long names get smaller, so that a word of up to 12 letters stays in one piece. */}
            <span className="w-full leading-tight font-bold wrap-anywhere" style={{ fontSize: `clamp(0.75rem, ${Math.round(155 / longest)}cqi, 1.125rem)` }}>{player.nickname}</span>
            <span className="tabular-nums">{s.score.toLocaleString("en")}</span>
          </li>
        );
      })}
    </ol>
  );
}

function Ranking({ state }: { state: PlayerState }) {
  return (
    <div className="card rounded-tl-none px-1 py-2 [--lift:8px] sm:p-4">
      <table className="w-full text-left text-sm sm:text-base">
        <caption className="sr-only">Final ranking</caption>
        <thead>
          <tr>
            <th scope="col" className="px-1 py-2 sm:px-3"><span aria-hidden>#</span><span className="sr-only">Rank</span></th>
            <th scope="col" className="px-1">Player</th>
            <th scope="col" className="px-1 text-right">Score</th>
            <th scope="col" className="px-1 text-right">Correct</th>
            <th scope="col" className="px-1 text-right sm:pr-3">Average time</th>
          </tr>
        </thead>
        <tbody className="divide-y-2 divide-rule border-t-2 border-rule">
          {state.standings!.map((s) => {
            const player = state.players.find((p) => p.id === s.player_id)!;
            const mine = s.player_id === state.you.id;
            return (
              <tr key={s.player_id} className={mine ? "bg-accent font-bold" : ""}>
                <td className="title px-1 py-2.5 text-lg sm:px-3 sm:text-xl">{s.rank}</td>
                <td className="px-1">
                  <span className="flex items-center gap-1.5 sm:gap-3">
                    <span className="shrink-0"><Avatar code={player.avatar} label="" size={30} /></span>
                    <span className="wrap-anywhere">{player.nickname}{mine && " (you)"}</span>
                  </span>
                </td>
                <td className="px-1 text-right tabular-nums">{s.score.toLocaleString("en")}</td>
                <td className="px-1 text-right tabular-nums">{s.correct_count}/{s.answerable}</td>
                <td className="px-1 text-right whitespace-nowrap sm:pr-3 tabular-nums">{s.average_response_ms == null ? "–" : `${(s.average_response_ms / 1000).toFixed(1)} s`}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

/** The result of a finished game. */
export default function FinalScreen({ state }: { state: PlayerState }) {
  if (state.current_index === null) {
    return (
      <div className="mx-auto flex w-full max-w-xl flex-col gap-6">
        <h1 className="title text-5xl">Game over</h1>
        <p className="text-lg">The game ended before the first question.</p>
        <NextGame state={state} />
      </div>
    );
  }
  return (
    <div className="grid items-start gap-7 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-12">
      {state.standings![0].score > 0 && <Confetti />}
      <div className="flex flex-col gap-5 lg:sticky lg:top-5">
        <h1 className="title text-5xl lg:text-7xl">Game over</h1>
        <Podium state={state} />
        <div className="mt-2"><NextGame state={state} /></div>
      </div>
      <Tabs
        label="Results"
        tabs={[
          { id: "ranking", title: "Ranking", colour: "bg-white", content: <Ranking state={state} /> },
          { id: "review", title: "Review", colour: "bg-answer-d", content: <Review state={state} /> },
        ]}
      />
    </div>
  );
}
