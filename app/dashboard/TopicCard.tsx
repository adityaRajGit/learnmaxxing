import Link from "next/link";
import { TopicIcon } from "@/components/topic/TopicIcon";
import type { DashboardTopic, SetSummary } from "@/lib/content/dashboard";
import { StartGameButton } from "./StartGameButton";

const ORIGIN = { manual: "Typed", csv: "CSV", ai: "AI" } as const;
const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;

function Badge({ general }: { general: boolean }) {
  return (
    <span className={`rounded-full px-2 py-0.5 text-sm font-bold ${general ? "bg-accent" : "bg-ink/10"}`}>
      {general ? "General" : "Yours"}
    </span>
  );
}

function details(set: SetSummary): string {
  const parts = [`${set.published} published`];
  if (!set.general) {
    parts.unshift(ORIGIN[set.origin]);
    if (set.drafts > 0) parts.push(plural(set.drafts, "draft"));
  }
  return parts.join(" · ");
}

export function TopicCard({ topic, isAdmin }: { topic: DashboardTopic; isAdmin: boolean }) {
  const headingId = `topic-${topic.id}`;
  return (
    <section aria-labelledby={headingId} className="flex flex-col gap-4 rounded-2xl bg-white p-6 text-ink">
      <div className="flex items-start gap-3">
        <TopicIcon icon={topic.icon} size={32} />
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h2 id={headingId} className="min-w-0 text-xl font-black wrap-anywhere">{topic.name}</h2>
            {topic.general && <Badge general />}
          </div>
          <p className="text-sm">{plural(topic.sets.length, "set")} · {topic.published} published</p>
        </div>
      </div>
      <ul className="flex flex-col divide-y-2 divide-ink/10 border-y-2 border-ink/10">
        {topic.sets.map((set) => (
          <li key={set.id} className="py-3">
            <div className="flex flex-wrap items-center gap-2">
              {set.general && !isAdmin
                ? <span className="min-w-0 font-bold wrap-anywhere">{set.name}</span>
                : <Link href={`/sets/${set.id}`} className="min-w-0 py-2 font-bold underline wrap-anywhere">{set.name}</Link>}
              <Badge general={set.general} />
            </div>
            <p className="text-sm">{details(set)}</p>
          </li>
        ))}
      </ul>
      <StartGameButton topicId={topic.id} topicName={topic.name} playable={topic.published > 0} />
    </section>
  );
}
