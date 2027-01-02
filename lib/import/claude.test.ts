// @vitest-environment node
import Anthropic from "@anthropic-ai/sdk";
import { AnswerError, askForQuestions, checkSize, claudeProblem, questionRequest } from "./claude";
import { FileError, TOO_LARGE, type FileContent } from "./read-file";

vi.mock("server-only", () => ({}));
const pdf: FileContent = { kind: "pdf", base64: "JVBERi0=" };
const text: FileContent = { kind: "text", text: "Acids" };
let replies: [number, object][];
let sent: { url: string; body: Anthropic.MessageCreateParams }[];
beforeEach(() => {
  sent = [];
  vi.stubEnv("ANTHROPIC_API_KEY", "test");
  vi.stubGlobal("fetch", async (url: string, init: { body: string }) => {
    sent.push({ url, body: JSON.parse(init.body) });
    const [status, body] = replies.length > 1 ? replies.shift()! : replies[0];
    return new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json", "retry-after-ms": "1" } });
  });
});
afterEach(() => { vi.unstubAllGlobals(); vi.unstubAllEnvs(); vi.restoreAllMocks(); });
const settings = { count: 5, difficulty: "hard", instructions: "Only chapter 2" } as const;
const request = (content: FileContent) => questionRequest(content, "Chemistry", settings);
const check = (content: FileContent) => checkSize(content, request(content));
const error = (type: string) => ({ type: "error", error: { type, message: "x" } });

test("counts the document with the model that will read it", async () => {
  replies = [[200, { input_tokens: 100_000 }]];
  await check(pdf);
  expect(sent).toHaveLength(1);
  expect(sent[0].url).toMatch(/\/v1\/messages\/count_tokens/);
  expect(sent[0].body).toMatchObject({ model: "claude-haiku-5-5", messages: [{ content: [{ type: "document", source: { type: "base64", media_type: "application/pdf", data: "JVBERi0=" } }, { type: "text" }] }] });
});
test("over 100K tokens is too large, and so is what the API won't take", async () => {
  replies = [[200, { input_tokens: 100_001 }]];
  await expect(check(text)).rejects.toThrow(new FileError(TOO_LARGE));
  replies = [[413, error("request_too_large")]];
  await expect(check(pdf)).rejects.toThrow(new FileError(TOO_LARGE));
  sent = [];
  await expect(check({ kind: "text", text: "x".repeat(5_000_001) })).rejects.toThrow(new FileError(TOO_LARGE));
  expect(sent).toHaveLength(0);
});
test("a PDF that Claude can't open is the file's problem; anything else is ours", async () => {
  vi.spyOn(console, "error").mockImplementation(() => {});
  replies = [[400, error("invalid_request_error")], [200, { input_tokens: 5 }]];
  await expect(check(pdf)).rejects.toThrow(/Couldn't read this PDF/);
  expect(sent.map(({ url, body }) => [url.includes("/count_tokens"), (body.messages[0].content as { type: string }[]).map((b) => b.type)])).toEqual([[true, ["document", "text"]], [true, ["text"]]]);
  replies = [[400, error("invalid_request_error")]]; // also without the document, for example because we have no credit
  for (const content of [pdf, text]) expect(await check(content).catch(claudeProblem)).toBe("AI import isn't available right now. Try again later.");
  replies = [[529, error("overloaded_error")]];
  await expect(check(pdf)).rejects.toThrow(Anthropic.OverloadedError);
});
test("an overloaded API is asked again", async () => {
  replies = [[529, error("overloaded_error")], [200, { input_tokens: 5 }]];
  await check(pdf);
  expect(sent).toHaveLength(2);
});

const message = (stop_reason: string, text = "") => ({ id: "m", type: "message", role: "assistant", content: [{ type: "thinking", thinking: "", signature: "" }, { type: "text", text }], stop_reason, usage: { input_tokens: 900, output_tokens: 80 } });
const ask = () => askForQuestions(request(text));
const tokens = { input: 900, output: 80 };

test("asks for the questions with the host's settings, after the document", async () => {
  replies = [[200, message("end_turn", '{"questions": []}')]];
  expect(await ask()).toEqual({ answer: { questions: [] }, tokens });
  const { body } = sent[0];
  expect(body).toMatchObject({ model: "claude-haiku-5-5", max_tokens: 16000, output_config: { format: { type: "json_schema" } } });
  expect(body.messages[0].content).toEqual([
    { type: "document", source: { type: "text", media_type: "text/plain", data: "Acids" } },
    { type: "text", text: 'Write 5 questions about the document above. Difficulty: hard.\nThey are for a quiz on the topic "Chemistry".\nThe host\'s instructions: Only chapter 2' },
  ]);
});
test("only a refusal is the document's fault", async () => {
  vi.spyOn(console, "error").mockImplementation(() => {});
  const failure = async (reply: object) => { replies = [[200, reply]]; return ask().catch((e: AnswerError) => [e.message, e.refund, e.tokens]); };
  expect(await failure(message("refusal"))).toEqual(["The AI declined to process this document.", false, tokens]);
  expect(await failure(message("max_tokens", '{"questions": [{'))).toEqual(["Too many questions for this document. Try fewer.", true, tokens]);
  for (const reply of [message("end_turn", "Sorry"), message("model_context_window_exceeded")]) {
    expect(await failure(reply)).toEqual(["The AI's answer couldn't be read. Try again.", true, tokens]);
  }
});
test("a busy service and a broken setup get different messages", async () => {
  const problem = async (status: number) => { replies = [[status, error("x")]]; return ask().catch(claudeProblem); };
  for (const status of [429, 500, 529]) expect(await problem(status)).toBe("AI service busy. Try again.");
  for (const status of [400, 401, 402, 403]) expect(await problem(status)).toBe("AI import isn't available right now. Try again later.");
  vi.stubGlobal("fetch", async () => { throw new TypeError("fetch failed"); });
  await expect(ask().catch(claudeProblem)).resolves.toBe("AI service busy. Try again.");
  await expect(askForQuestions(request(text), AbortSignal.abort()).catch(claudeProblem)).resolves.toBe("AI service busy. Try again.");
  expect(claudeProblem(new Error("database"))).toBeNull();
});
