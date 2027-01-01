import { Avatar } from "@/components/avatar/Avatar";
import type { PlayerState } from "@/lib/game/state";
import NextGame from "./NextGame";
import Review from "./Review";
import Tabs from "./Tabs";

const CONFETTI = ["bg-answer-a", "bg-answer-b", "bg-answer-c", "bg-answer-d", "bg-accent"];

/** Falls once. Invisible without its animation, so reduced motion shows nothing. */
function Confetti() {
  return (
    <div aria-hidden className="pointer-events-none fixed inset-0 z-20 overflow-hidden">
      {Array.from({ length: 40 }, (_, i) => (
        <span
          key={i}
          className={`absolute top-0 h-4 w-2 opacity-0 motion-safe:animate-confetti ${CONFETTI[i % CONFETTI.length]}`}
          style={{ left: `${(i * 37) % 100}%`, animationDelay: `${0.8 + (i % 8) * 0.15}s`, animationDuration: `${2 + (i % 5) * 0.3}s` }}
        />
      ))}
    </div>
  );
}

// First place stands in the middle. Steps are as high as the rank, so players who share one are level.
const PLACES = ["order-2", "order-1", "order-3"];
const STEPS: Record<number, string> = { 1: "h-28 bg-accent text-ink", 2: "h-20 bg-white text-ink", 3: "h-14 bg-white/70 text-ink" };

function Podium({ state }: { state: PlayerState }) {
  return (
    <ol aria-label="Podium" className="flex items-end justify-center gap-2">
      {state.standings!.slice(0, 3).map((s, i) => {
        const player = state.players.find((p) => p.id === s.player_id)!;
        return (
          <li key={s.player_id} className={`flex min-w-0 max-w-28 flex-1 flex-col items-center gap-1 motion-safe:animate-rise ${PLACES[i]}`} style={{ animationDelay: `${(2 - i) * 0.3}s` }}>
            <Avatar code={player.avatar} label="" size={i === 0 ? 80 : 64} />
            <span className="w-full font-bold wrap-anywhere">{player.nickname}</span>
            <span className="tabular-nums">{s.score.toLocaleString("en")}</span>
            <span className={`flex w-full items-start justify-center rounded-t-xl pt-2 text-3xl font-black ${STEPS[s.rank]}`}>{s.rank}</span>
          </li>
        );
      })}
    </ol>
  );
}

function Ranking({ state }: { state: PlayerState }) {
  return (
    <div className="rounded-2xl bg-white p-3 text-ink">
      <table className="w-full text-left text-sm">
        <caption className="sr-only">Final ranking</caption>
        <thead>
          <tr>
            <th scope="col" className="px-1 py-2"><span aria-hidden>#</span><span className="sr-only">Rank</span></th>
            <th scope="col" className="px-1">Player</th>
            <th scope="col" className="px-1 text-right">Score</th>
            <th scope="col" className="px-1 text-right">Correct</th>
            <th scope="col" className="px-1 text-right">Average time</th>
          </tr>
        </thead>
        <tbody>
          {state.standings!.map((s) => {
            const player = state.players.find((p) => p.id === s.player_id)!;
            const mine = s.player_id === state.you.id;
            return (
              <tr key={s.player_id} className={mine ? "bg-accent/40 font-black" : ""}>
                <td className="rounded-l-lg px-1 py-2 tabular-nums">{s.rank}</td>
                <td className="px-1">
                  <span className="flex items-center gap-1">
                    <span className="shrink-0"><Avatar code={player.avatar} label="" size={24} /></span>
                    <span className="wrap-anywhere">{player.nickname}{mine && " (you)"}</span>
                  </span>
                </td>
                <td className="px-1 text-right tabular-nums">{s.score.toLocaleString("en")}</td>
                <td className="px-1 text-right tabular-nums">{s.correct_count}/{s.answerable}</td>
                <td className="rounded-r-lg px-1 text-right whitespace-nowrap tabular-nums">{s.average_response_ms == null ? "–" : `${(s.average_response_ms / 1000).toFixed(1)} s`}</td>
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
  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-3xl font-black">Game over</h1>
      {state.current_index === null ? <p>The game ended before the first question.</p> : (
        <>
          {state.standings![0].score > 0 && <Confetti />}
          <Tabs
            label="Results"
            tabs={[
              { id: "ranking", title: "Ranking", content: <div className="flex flex-col gap-6"><Podium state={state} /><Ranking state={state} /></div> },
              { id: "review", title: "Review", content: <Review state={state} /> },
            ]}
          />
        </>
      )}
      <NextGame state={state} />
    </div>
  );
}
