import "server-only";
import { ApiError, requireId } from "@/lib/api/errors";
import type { HostContext, JsonBody } from "@/lib/api/host-route";
import { checkNewSet } from "@/lib/content/sets";
import { createAdminClient } from "@/lib/supabase/admin";
import { FILE_TYPES, fileProblem, fileTypeOf, type ImportRun, type ImportSettings } from "./rules";
import { readSettings } from "./settings";

const COLUMNS = "id, created_at, filename, status, error, settings, generated_count, set:question_sets(id, name)";
type Row = {
  id: string; created_at: string; filename: string; status: ImportRun["status"]; error: string | null;
  settings: ImportSettings; generated_count: number | null; set: ImportRun["set"];
};
const toRun = (r: Row): ImportRun => ({
  id: r.id, createdAt: r.created_at, filename: r.filename, status: r.status, error: r.error,
  requested: r.settings.count, saved: r.generated_count, set: r.set,
});

/** Creates the set and the run. The browser then uploads the file to `path`. */
export async function createRun(host: HostContext, body: JsonBody): Promise<{ id: string; path: string }> {
  const filename = typeof body.filename === "string" ? body.filename.trim().replaceAll("\0", "") : "";
  const problem = fileProblem(filename, typeof body.size === "number" ? body.size : 0);
  const type = fileTypeOf(filename);
  if (problem || !type) throw new ApiError(400, problem ?? "Choose a PDF, DOCX or TXT file.", "file");
  const settings = readSettings(body);
  const { name, topicId, general } = await checkNewSet(host, body);
  const { data, error } = await createAdminClient().rpc("create_import", {
    p_owner_id: host.user.id, p_topic_id: topicId, p_name: name, p_general: general,
    p_filename: [...filename].slice(-255).join(""), p_type: type, p_mime_type: FILE_TYPES[type].mime, p_settings: settings,
  });
  if (error?.message === "too_many_runs") throw new ApiError(409, "Wait for your other imports to finish.");
  if (error) throw error;
  return { id: data, path: `${host.user.id}/${data}/document.${type}` };
}

/** A run of the caller's. Anyone else's is a 404. */
export async function getRun({ db }: HostContext, rawId: unknown): Promise<ImportRun> {
  const { data, error } = await db.from("documents").select(COLUMNS).eq("id", requireId(rawId, "Import")).maybeSingle<Row>();
  if (error) throw error;
  if (!data) throw new ApiError(404, "Import not found.");
  return toRun(data);
}
