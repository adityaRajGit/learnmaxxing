import Link from "next/link";
import { ArrowRight } from "@phosphor-icons/react/dist/ssr";
import type { DashboardTopic, SetSummary } from "@/lib/content/dashboard";
import { StartGameButton } from "./StartGameButton";

const ORIGIN = { manual: "Typed", csv: "CSV", ai: "AI" } as const;
const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;

function details(set: SetSummary): string {
  const parts = [`${set.published} published`];
  if (!set.general) {
    parts.unshift(ORIGIN[set.origin]);
    if (set.drafts > 0) parts.push(plural(set.drafts, "draft"));
  }
  return parts.join(" · ");
}

/** A topic's sheet: its sets, and the button to play them. */
export function TopicCard({ topic, isAdmin, colour }: { topic: DashboardTopic; isAdmin: boolean; colour: string }) {
  const headingId = `topic-${topic.id}`;
  return (
    <section aria-labelledby={headingId} className={`card flex flex-col gap-5 rounded-tl-none p-4 [--lift:8px] sm:p-6 ${colour}`}>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-3">
            <h2 id={headingId} className="title min-w-0 text-4xl wrap-anywhere lg:text-5xl">{topic.name}</h2>
            {topic.general && <span className="tag">General</span>}
          </div>
          <p className="mt-1.5">{plural(topic.sets.length, "set")} · {topic.published} published</p>
        </div>
        <StartGameButton topicId={topic.id} topicName={topic.name} playable={topic.published > 0} />
      </div>
      <ul className="divide-y-2 divide-rule rounded-xl border-3 border-ink bg-white">
        {topic.sets.map((set) => {
          const text = (
            <span className="min-w-0 flex-1">
              <span className="flex flex-wrap items-center gap-x-3 gap-y-1">
                <span className="min-w-0 text-lg font-bold wrap-anywhere group-hover:underline">{set.name}</span>
                <span className={`tag ${set.general ? "bg-accent" : ""}`}>{set.general ? "General" : "Yours"}</span>
              </span>
              <span className="block text-sm">{details(set)}</span>
            </span>
          );
          const row = "flex min-h-18 items-center gap-3 px-4 py-2.5";
          return (
            <li key={set.id}>
              {set.general && !isAdmin ? <div className={row}>{text}</div> : (
                <Link href={`/sets/${set.id}`} className={`group ${row} rounded-lg -outline-offset-4 hover:bg-cream`}>
                  {text}
                  <ArrowRight weight="bold" size={22} aria-hidden className="shrink-0 transition-transform motion-safe:group-hover:translate-x-1" />
                </Link>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
