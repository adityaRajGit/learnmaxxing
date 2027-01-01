import "server-only";
import type { PostgrestError } from "@supabase/supabase-js";
import { ApiError, requireId } from "@/lib/api/errors";
import type { HostContext, JsonBody } from "@/lib/api/host-route";
import { createAdminClient } from "@/lib/supabase/admin";
import { checkQuestion } from "./question-rules";
import { findEditableSet } from "./sets";
import type { Question } from "./types";

const COLUMNS = "id, text, options, correct_index, explanation, source_quote, status";
type Row = {
  id: string; text: string; options: string[]; correct_index: number;
  explanation: string | null; source_quote: string | null; status: Question["status"];
};
const toQuestion = (r: Row): Question => ({
  id: r.id, text: r.text, options: r.options, correctIndex: r.correct_index,
  explanation: r.explanation, sourceQuote: r.source_quote, status: r.status,
});

function validColumns(body: JsonBody) {
  const { value, problems } = checkQuestion(body);
  if (problems) throw new ApiError(400, problems[0].message, problems[0].field);
  return { text: value.text, options: value.options, correct_index: value.correctIndex, explanation: value.explanation };
}

// The database has the last word, e.g. when it folds the case of a letter differently from JavaScript.
const saveError = (e: PostgrestError) => (e.code === "23514" ? new ApiError(400, "That question isn't valid. Check the text and options.") : e);

/** The set a question is in, if the caller may edit it. */
async function findEditableQuestion(host: HostContext, rawId: unknown) {
  const id = requireId(rawId, "Question");
  // Admins may look up any question's set; findEditableSet then decides whether they may edit it.
  const { data, error } = await (host.isAdmin ? createAdminClient() : host.db)
    .from("questions").select("set_id").eq("id", id).maybeSingle<{ set_id: string }>();
  if (error) throw error;
  if (!data) throw new ApiError(404, "Question not found.");
  const { client } = await findEditableSet(host, data.set_id).catch((e) => {
    throw e instanceof ApiError ? new ApiError(404, "Question not found.") : e;
  });
  return { id, client };
}

export async function listQuestions(host: HostContext, setId: unknown): Promise<Question[]> {
  const { set, client } = await findEditableSet(host, setId);
  const { data, error } = await client.from("questions").select(COLUMNS).eq("set_id", set.id)
    .order("position").order("created_at").order("id").overrideTypes<Row[], { merge: false }>();
  if (error) throw error;
  return data.map(toQuestion);
}

export async function createQuestion(host: HostContext, setId: unknown, body: JsonBody): Promise<Question> {
  const { set, client } = await findEditableSet(host, setId);
  const columns = validColumns(body);
  const last = await client.from("questions").select("position").eq("set_id", set.id)
    .order("position", { ascending: false }).limit(1).maybeSingle<{ position: number }>();
  if (last.error) throw last.error;
  const { data, error } = await client.from("questions")
    .insert({ ...columns, set_id: set.id, position: (last.data?.position ?? -1) + 1, status: "published" })
    .select(COLUMNS).single<Row>();
  if (error) throw saveError(error);
  return toQuestion(data);
}

export async function updateQuestion(host: HostContext, rawId: unknown, body: JsonBody): Promise<Question> {
  const { id, client } = await findEditableQuestion(host, rawId);
  const { data, error } = await client.from("questions").update(validColumns(body)).eq("id", id).select(COLUMNS).maybeSingle<Row>();
  if (error) throw saveError(error);
  if (!data) throw new ApiError(404, "Question not found.");
  return toQuestion(data);
}

export async function deleteQuestion(host: HostContext, rawId: unknown): Promise<void> {
  const { id, client } = await findEditableQuestion(host, rawId);
  const { error } = await client.from("questions").delete().eq("id", id);
  if (error) throw error;
}

function idList(value: unknown): string[] {
  if (!Array.isArray(value)) throw new ApiError(400, "Send a list of question ids.");
  return value.map((id) => requireId(id, "Question"));
}

export async function reorderQuestions(host: HostContext, setId: unknown, body: JsonBody): Promise<void> {
  const { set, client } = await findEditableSet(host, setId);
  const { data, error } = await client.rpc("reorder_questions", { p_set_id: set.id, p_ids: idList(body.ids) });
  if (error) throw error;
  if (!data) throw new ApiError(409, "The questions changed. Reload and try again.");
}

export async function setQuestionsStatus(host: HostContext, setId: unknown, body: JsonBody): Promise<number> {
  const { set, client } = await findEditableSet(host, setId);
  if (body.status !== "draft" && body.status !== "published") throw new ApiError(400, "Status must be draft or published.");
  const { data, error } = await client.rpc("set_questions_status", {
    p_set_id: set.id, p_ids: body.ids === "all" ? null : idList(body.ids), p_status: body.status,
  });
  if (error) throw error;
  return data as number;
}
