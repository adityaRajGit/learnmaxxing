import "server-only";
import { ApiError } from "@/lib/api/errors";
import type { HostContext, JsonBody } from "@/lib/api/host-route";
import { CSV_MAX_BYTES, parseQuestionsCsv } from "./csv";
import type { QuestionContent } from "./question-rules";
import { checkNewSet } from "./sets";

export type CsvPreview = { count: number; sample: QuestionContent[] };

function readQuestions(body: JsonBody): QuestionContent[] {
  if (typeof body.csv !== "string") throw new ApiError(400, "Choose a CSV file.");
  if (Buffer.byteLength(body.csv) > CSV_MAX_BYTES) throw new ApiError(400, "The file is bigger than 1 MB.");
  const { questions, errors } = parseQuestionsCsv(body.csv);
  if (errors) throw new ApiError(400, "Nothing was imported. Fix these problems and try again.", undefined, errors);
  return questions;
}

export function previewCsv(body: JsonBody): CsvPreview {
  const questions = readQuestions(body);
  return { count: questions.length, sample: questions.slice(0, 5) };
}

/** Creates the set with every question, or nothing. Returns the new set's id. */
export async function importCsv(host: HostContext, body: JsonBody): Promise<string> {
  const questions = readQuestions(body);
  const { name, topicId, general, client } = await checkNewSet(host, body);
  const { data, error } = await client.rpc("import_csv_set", {
    p_topic_id: topicId, p_owner_id: host.user.id, p_name: name, p_general: general, p_questions: questions,
  });
  if (error?.code === "23514") throw new ApiError(400, "The database refused one of the questions. Check the text and options.");
  if (error) throw error;
  return data as string;
}
