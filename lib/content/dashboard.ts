import "server-only";
import type { HostContext } from "@/lib/api/host-route";
import { listTopics } from "./topics";
import type { QuestionSet, Topic } from "./types";

/** General sets show a name and a published count only, so they have no origin or drafts. */
export type SetSummary = { id: string; name: string; published: number } & (
  | { general: true }
  | { general: false; origin: QuestionSet["origin"]; drafts: number }
);
export type DashboardTopic = Topic & { sets: SetSummary[]; published: number };

type GeneralRow = { id: string; topic_id: string; name: string; published_count: number };
type Count = [{ count: number }];
type OwnRow = { id: string; topic_id: string; name: string; origin: QuestionSet["origin"]; published: Count; drafts: Count };

/** Topics with at least one set the host can see, by name. Own sets are only the host's private ones. */
export async function getDashboard(host: HostContext): Promise<DashboardTopic[]> {
  const [topics, general, own] = await Promise.all([
    listTopics(host),
    host.db.rpc("list_general_sets").order("name"),
    host.db.from("question_sets")
      .select("id, topic_id, name, origin, published:questions(count), drafts:questions(count)")
      .eq("published.status", "published").eq("drafts.status", "draft")
      .order("name").overrideTypes<OwnRow[], { merge: false }>(),
  ]);
  if (general.error) throw general.error;
  if (own.error) throw own.error;

  const byTopic = new Map<string, SetSummary[]>();
  const add = (topicId: string, set: SetSummary) => byTopic.set(topicId, [...(byTopic.get(topicId) ?? []), set]);
  for (const s of general.data as GeneralRow[]) add(s.topic_id, { id: s.id, name: s.name, published: s.published_count, general: true });
  for (const s of own.data) {
    add(s.topic_id, { id: s.id, name: s.name, published: s.published[0].count, general: false, origin: s.origin, drafts: s.drafts[0].count });
  }
  return topics.flatMap((topic) => {
    const sets = byTopic.get(topic.id);
    return sets ? [{ ...topic, sets, published: sets.reduce((sum, s) => sum + s.published, 0) }] : [];
  });
}
