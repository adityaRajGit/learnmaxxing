import "server-only";
import { after } from "next/server";
import { ApiError, requireId } from "@/lib/api/errors";
import type { HostContext, JsonBody } from "@/lib/api/host-route";
import { checkNewSet } from "@/lib/content/sets";
import { createAdminClient } from "@/lib/supabase/admin";
import { AI_IMPORTS_PER_DAY, AI_IMPORTS_PER_USER, FILE_TYPES, fileProblem, fileTypeOf, type ImportRun, type ImportSettings } from "./rules";
import type { Tokens } from "./claude";
import { readSettings } from "./settings";

const COLUMNS = "id, created_at, filename, status, error, settings, generated_count, quota_counted_at, quota_refunded_at, set:question_sets(id, name)";
type Row = {
  id: string; created_at: string; filename: string; status: ImportRun["status"]; error: string | null;
  settings: ImportSettings; generated_count: number | null;
  quota_counted_at: string | null; quota_refunded_at: string | null; set: ImportRun["set"];
};
const toRun = (r: Row): ImportRun => ({
  id: r.id, createdAt: r.created_at, filename: r.filename, status: r.status, error: r.error,
  requested: r.settings.count, saved: r.generated_count, set: r.set,
  quota: r.quota_counted_at ? "counted" : r.quota_refunded_at ? "refunded" : "unused",
});

/** The host's own runs. Row Level Security hides general sets from everyone, so admins read through the service role. */
const ownRuns = ({ user, isAdmin, db }: HostContext) =>
  (isAdmin ? createAdminClient() : db).from("documents").select(COLUMNS).eq("owner_id", user.id);

const NONE_LEFT = `You've used all ${AI_IMPORTS_PER_USER} AI imports.`;
const PAUSED = "AI imports are paused for today. Try tomorrow.";

/** How many imports the host has left, or null for an admin, who has no limit. */
export async function importsLeft({ db, isAdmin }: HostContext): Promise<number | null> {
  if (isAdmin) return null;
  const { count, error } = await db.from("documents").select("id", { count: "exact", head: true }).not("quota_counted_at", "is", null);
  if (error) throw error;
  return Math.max(0, AI_IMPORTS_PER_USER - (count ?? 0));
}

/** Deletes the files of runs that are over. Each run does this at its end, and every status check in case one couldn't. */
export async function removeOldFiles(): Promise<void> {
  const client = createAdminClient();
  const { data, error } = await client.from("documents").select("id, storage_path").in("status", ["done", "failed"]).not("storage_path", "is", null)
    .limit(100).overrideTypes<{ id: string; storage_path: string }[], { merge: false }>();
  if (error) throw error;
  if (data.length === 0) return;
  const removed = await client.storage.from("documents").remove(data.map((d) => d.storage_path));
  if (removed.error) throw removed.error;
  const cleared = await client.from("documents").update({ storage_path: null }).in("id", data.map((d) => d.id));
  if (cleared.error) throw cleared.error;
}

/** Ends runs that got stuck. Called whenever a status is read, so no scheduled job is needed. */
export async function endStuckRuns(): Promise<void> {
  const { error } = await createAdminClient().rpc("expire_imports");
  if (error) throw error;
  after(() => removeOldFiles().catch(console.error));
}

/** Starts a run of the caller's. It can only be started once. */
export async function startRun(host: HostContext, rawId: unknown): Promise<ImportRun> {
  const run = await getRun(host, rawId);
  const { data, error } = await createAdminClient().rpc("start_import", { p_id: run.id, p_owner_id: host.user.id });
  if (error) throw error;
  if (!data) throw new ApiError(409, "This import has already started.");
  return { ...run, status: "generating" };
}

/** Counts a run as an import. Returns why it can't be, or null. Runs that start together take turns. */
export async function claimRun(id: string, isAdmin: boolean): Promise<string | null> {
  const { error } = await createAdminClient().rpc("claim_import", { p_id: id, p_per_user: isAdmin ? null : AI_IMPORTS_PER_USER, p_per_day: AI_IMPORTS_PER_DAY });
  if (error?.message === "user_limit") return NONE_LEFT;
  if (error?.message === "day_limit") return PAUSED;
  if (error) throw error;
  return null;
}

/** Ends a run that didn't work. `refund` gives the import back, for failures on our side. */
export async function failRun(id: string, message: string, { refund, tokens }: { refund: boolean; tokens?: Tokens }): Promise<void> {
  const { error } = await createAdminClient().rpc("fail_import", {
    p_id: id, p_error: message, p_refund: refund, p_input_tokens: tokens?.input ?? null, p_output_tokens: tokens?.output ?? null,
  });
  if (error) throw error;
}

/** Creates the set and the run. The browser then uploads the file to `path`. */
export async function createRun(host: HostContext, body: JsonBody): Promise<{ id: string; path: string }> {
  const filename = typeof body.filename === "string" ? body.filename.trim().replaceAll("\0", "") : "";
  const problem = fileProblem(filename, typeof body.size === "number" ? body.size : 0);
  const type = fileTypeOf(filename);
  if (problem || !type) throw new ApiError(400, problem ?? "Choose a PDF, DOCX or TXT file.", "file");
  const settings = readSettings(body);
  const { name, topicId, general } = await checkNewSet(host, body);
  if ((await importsLeft(host)) === 0) throw new ApiError(403, NONE_LEFT); // saves a useless upload; claimRun decides
  await endStuckRuns();
  const { data, error } = await createAdminClient().rpc("create_import", {
    p_owner_id: host.user.id, p_topic_id: topicId, p_name: name, p_general: general,
    p_filename: [...filename].slice(-255).join(""), p_type: type, p_mime_type: FILE_TYPES[type].mime, p_settings: settings,
  });
  if (error?.message === "too_many_runs") throw new ApiError(409, "Wait for your other imports to finish.");
  if (error) throw error;
  return { id: data, path: `${host.user.id}/${data}/document.${type}` };
}

const RECENT = 5;

/** For the dashboard: the host's last imports, and how many they have left. */
export async function getImports(host: HostContext): Promise<{ runs: ImportRun[]; left: number | null }> {
  await endStuckRuns(); // first, because it can give an import back
  const [{ data, error }, left] = await Promise.all([
    ownRuns(host).order("created_at", { ascending: false }).limit(RECENT).overrideTypes<Row[], { merge: false }>(),
    importsLeft(host),
  ]);
  if (error) throw error;
  return { runs: data.map(toRun), left };
}

/** The import that is adding questions to this set right now, or null. */
export async function getSetRun(host: HostContext, setId: string): Promise<ImportRun | null> {
  await endStuckRuns(); // this can delete the set
  const { data, error } = await ownRuns(host).eq("set_id", requireId(setId, "Set")).eq("status", "generating").maybeSingle<Row>();
  if (error) throw error;
  return data && toRun(data);
}

/** A run of the caller's. Anyone else's is a 404. */
export async function getRun(host: HostContext, rawId: unknown): Promise<ImportRun> {
  await endStuckRuns();
  const { data, error } = await ownRuns(host).eq("id", requireId(rawId, "Import")).maybeSingle<Row>();
  if (error) throw error;
  if (!data) throw new ApiError(404, "Import not found.");
  return toRun(data);
}
