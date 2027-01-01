import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { ApiError, requireId } from "@/lib/api/errors";
import type { HostContext, JsonBody } from "@/lib/api/host-route";
import { createAdminClient } from "@/lib/supabase/admin";
import { cleanName, SET_NAME_MAX } from "./names";
import { findTopic } from "./topics";
import type { QuestionSet } from "./types";

const COLUMNS = "id, name, topic_id, is_general, origin";
type Row = { id: string; name: string; topic_id: string; is_general: boolean; origin: QuestionSet["origin"] };
const toSet = (r: Row): QuestionSet => ({ id: r.id, name: r.name, topicId: r.topic_id, general: r.is_general, origin: r.origin });

const NEEDS_GENERAL_TOPIC = "A general set needs a general topic.";

/**
 * A set the caller may edit, with the client to edit it through: their own session for their own sets,
 * the service role for general sets (admins only). Anyone else gets a 404.
 */
export async function findEditableSet({ db, isAdmin }: HostContext, rawId: unknown): Promise<{ set: QuestionSet; client: SupabaseClient }> {
  const id = requireId(rawId, "Set");
  const own = await db.from("question_sets").select(COLUMNS).eq("id", id).maybeSingle<Row>();
  if (own.error) throw own.error;
  if (own.data) return { set: toSet(own.data), client: db };
  if (isAdmin) {
    const client = createAdminClient();
    const general = await client.from("question_sets").select(COLUMNS).eq("id", id).eq("is_general", true).maybeSingle<Row>();
    if (general.error) throw general.error;
    if (general.data) return { set: toSet(general.data), client };
  }
  throw new ApiError(404, "Set not found.");
}

/** Checks the name, topic and general flag of a set about to be created, and picks the client to create it with. */
export async function checkNewSet(host: HostContext, body: JsonBody) {
  const general = body.general === true;
  if (general && !host.isAdmin) throw new ApiError(403, "Only an admin can create general sets.");
  const name = cleanName(body.name, SET_NAME_MAX, "Set name");
  const topic = await findTopic(host, body.topicId);
  if (general && !topic.general) throw new ApiError(400, NEEDS_GENERAL_TOPIC, "topicId");
  return { name, topicId: topic.id, general, client: general ? createAdminClient() : host.db };
}

export async function createSet(host: HostContext, body: JsonBody): Promise<QuestionSet> {
  const { name, topicId, general, client } = await checkNewSet(host, body);
  const { data, error } = await client.from("question_sets")
    .insert({ name, topic_id: topicId, owner_id: host.user.id, is_general: general, origin: "manual" }).select(COLUMNS).single<Row>();
  if (error) throw error;
  return toSet(data);
}

export async function updateSet(host: HostContext, id: unknown, body: JsonBody): Promise<QuestionSet> {
  const { set, client } = await findEditableSet(host, id);
  const changes: { name?: string; topic_id?: string } = {};
  if (body.name !== undefined) changes.name = cleanName(body.name, SET_NAME_MAX, "Set name");
  if (body.topicId !== undefined) {
    const topic = await findTopic(host, body.topicId);
    if (set.general && !topic.general) throw new ApiError(400, NEEDS_GENERAL_TOPIC, "topicId");
    changes.topic_id = topic.id;
  }
  if (Object.keys(changes).length === 0) throw new ApiError(400, "Nothing to change.");
  const { data, error } = await client.from("question_sets").update(changes).eq("id", set.id).select(COLUMNS).maybeSingle<Row>();
  if (error) throw error;
  if (!data) throw new ApiError(404, "Set not found.");
  return toSet(data);
}

export async function deleteSet(host: HostContext, id: unknown): Promise<void> {
  const { set, client } = await findEditableSet(host, id);
  const { error } = await client.from("question_sets").delete().eq("id", set.id);
  if (error) throw error;
}
