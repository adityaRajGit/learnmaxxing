import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";
import { pickQuestions } from "./check-questions";
import { AnswerError, askForQuestions, checkSize, claudeProblem, questionRequest, type Tokens } from "./claude";
import { FileError, readFile } from "./read-file";
import { fileTypeOf, type ImportSettings } from "./rules";
import { claimRun, failRun, removeOldFiles } from "./runs";

/** Well under the 5 minutes after which a run counts as stuck, and under the route's maxDuration. */
const TIME_LIMIT_MS = 150_000;
const SET_DELETED = "The set was deleted before its questions were ready.";

type Row = { storage_path: string; settings: ImportSettings; set: { topic: { name: string } } | null };

/** Turns the file of a started run into draft questions. Never throws: whatever happens ends the run. */
export async function generate(id: string, isAdmin: boolean): Promise<void> {
  try {
    await makeQuestions(id, isAdmin).catch((e) => failRun(id, ...toFailure(e)));
    await removeOldFiles();
  } catch (e) {
    console.error(e); // the next status check ends the run and removes the file
  }
}

function toFailure(e: unknown): [message: string, { refund: boolean; tokens?: Tokens }] {
  if (e instanceof FileError) return [e.message, { refund: true }]; // nothing was counted yet
  if (e instanceof AnswerError) return [e.message, e];
  console.error(e);
  return [claudeProblem(e) ?? "Something went wrong. Try again.", { refund: true }];
}

async function makeQuestions(id: string, isAdmin: boolean): Promise<void> {
  const signal = AbortSignal.timeout(TIME_LIMIT_MS);
  const client = createAdminClient();
  const { data: run, error } = await client.from("documents").select("storage_path, settings, set:question_sets(topic:topics(name))").eq("id", id).single<Row>();
  if (error) throw error;
  if (!run.set) throw new FileError(SET_DELETED);

  const file = await client.storage.from("documents").download(run.storage_path);
  if (file.error) {
    console.error(file.error);
    throw new FileError("The upload didn't finish. Try again.");
  }
  const content = await readFile(fileTypeOf(run.storage_path)!, Buffer.from(await file.data.arrayBuffer()));
  const request = questionRequest(content, run.set.topic.name, run.settings);
  await checkSize(content, request, signal);

  const refused = await claimRun(id, isAdmin);
  if (refused) throw new FileError(refused);
  const { answer, tokens } = await askForQuestions(request, signal);
  const questions = pickQuestions(answer, run.settings.count);
  if (questions.length === 0) throw new AnswerError("Couldn't generate usable questions from this document.", false, tokens);

  const saved = await client.rpc("save_import", { p_id: id, p_questions: questions, p_input_tokens: tokens.input, p_output_tokens: tokens.output });
  if (saved.error) throw saved.error;
  if (saved.data === "set_deleted") throw new AnswerError(SET_DELETED, false, tokens);
}
