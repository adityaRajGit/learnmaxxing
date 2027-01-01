import "server-only";
import type { PostgrestError, SupabaseClient } from "@supabase/supabase-js";
import { ApiError, requireId } from "@/lib/api/errors";
import type { HostContext, JsonBody } from "@/lib/api/host-route";
import { createAdminClient } from "@/lib/supabase/admin";
import { DEFAULT_ICON } from "./icons";
import { cleanIcon, cleanName, TOPIC_NAME_MAX } from "./names";
import type { Topic } from "./types";

const COLUMNS = "id, name, icon, owner_id";
type Row = { id: string; name: string; icon: string; owner_id: string | null };
const toTopic = (r: Row): Topic => ({ id: r.id, name: r.name, icon: r.icon, general: r.owner_id === null });

/** Every topic the caller can see, by name. */
export async function listTopics({ db }: HostContext): Promise<Topic[]> {
  const { data, error } = await db.from("topics").select(COLUMNS).order("name").overrideTypes<Row[], { merge: false }>();
  if (error) throw error;
  return data.map(toTopic);
}

/** A topic the caller can see: general, or their own. */
export async function findTopic({ db }: HostContext, id: unknown): Promise<Topic> {
  const { data, error } = await db.from("topics").select(COLUMNS).eq("id", requireId(id, "Topic")).maybeSingle<Row>();
  if (error) throw error;
  if (!data) throw new ApiError(404, "Topic not found.");
  return toTopic(data);
}

async function saveError(db: SupabaseClient, error: PostgrestError, name: string, general: boolean): Promise<Error> {
  const taken = error.message === "topic_name_taken_by_general" || (general && error.code === "23505");
  if (taken) {
    // Use the existing topic's own spelling: "chemistry" -> "Chemistry already exists".
    const { data } = await db.from("topics").select("name").is("owner_id", null)
      .ilike("name", name.replace(/[\\%_]/g, "\\$&")).limit(1).maybeSingle<{ name: string }>();
    return new ApiError(409, `${data?.name ?? name} already exists — pick it from the list.`, "name");
  }
  if (error.code === "23505") return new ApiError(409, `You already have a topic called ${name}.`, "name");
  return error;
}

export async function createTopic({ user, isAdmin, db }: HostContext, body: JsonBody): Promise<Topic> {
  const general = body.general === true;
  if (general && !isAdmin) throw new ApiError(403, "Only an admin can create general topics.");
  const name = cleanName(body.name, TOPIC_NAME_MAX, "Topic name");
  const icon = body.icon === undefined ? DEFAULT_ICON : cleanIcon(body.icon);
  const client = general ? createAdminClient() : db;
  const { data, error } = await client.from("topics")
    .insert({ name, icon, owner_id: general ? null : user.id }).select(COLUMNS).single<Row>();
  if (error) throw await saveError(db, error, name, general);
  return toTopic(data);
}

export async function updateTopic(host: HostContext, id: unknown, body: JsonBody): Promise<Topic> {
  const topic = await findTopic(host, id);
  if (topic.general && !host.isAdmin) throw new ApiError(403, "Only an admin can change general topics.");
  const changes: { name?: string; icon?: string } = {};
  if (body.name !== undefined) changes.name = cleanName(body.name, TOPIC_NAME_MAX, "Topic name");
  if (body.icon !== undefined) changes.icon = cleanIcon(body.icon);
  if (Object.keys(changes).length === 0) throw new ApiError(400, "Nothing to change.");
  const client = topic.general ? createAdminClient() : host.db;
  const { data, error } = await client.from("topics").update(changes).eq("id", topic.id).select(COLUMNS).maybeSingle<Row>();
  if (error) throw await saveError(host.db, error, changes.name ?? topic.name, topic.general);
  if (!data) throw new ApiError(404, "Topic not found.");
  return toTopic(data);
}

export async function deleteTopic(host: HostContext, id: unknown): Promise<void> {
  const topic = await findTopic(host, id);
  if (!topic.general) {
    const { error } = await host.db.from("topics").delete().eq("id", topic.id);
    if (error) throw error;
    return;
  }
  if (!host.isAdmin) throw new ApiError(403, "Only an admin can delete general topics.");
  const { error } = await createAdminClient().rpc("delete_general_topic", { p_topic_id: topic.id, p_admin_id: host.user.id });
  if (error?.message === "topic_has_other_users_sets") throw new ApiError(409, "Users have sets in this topic");
  if (error) throw error;
}
