// @vitest-environment node
import Anthropic from "@anthropic-ai/sdk";
import { checkSize, documentBlock, MODEL } from "./claude";
import { FileError, TOO_LARGE, type FileContent } from "./read-file";

vi.mock("server-only", () => ({}));
const pdf: FileContent = { kind: "pdf", base64: "JVBERi0=" };
const text: FileContent = { kind: "text", text: "Acids" };
let replies: [number, object][];
let sent: { url: string; body: { model: string; messages: unknown } }[];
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
const check = (content: FileContent) => checkSize(content, { model: MODEL, messages: [{ role: "user", content: [documentBlock(content)] }] });
const error = (type: string) => ({ type: "error", error: { type, message: "x" } });

test("counts the document with the model that will read it", async () => {
  replies = [[200, { input_tokens: 100_000 }]];
  await check(pdf);
  expect(sent).toHaveLength(1);
  expect(sent[0].url).toMatch(/\/v1\/messages\/count_tokens/);
  expect(sent[0].body).toMatchObject({ model: "claude-haiku-5-5", messages: [{ content: [{ type: "document", source: { type: "base64", media_type: "application/pdf" } }] }] });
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
  replies = [[400, error("invalid_request_error")]];
  await expect(check(pdf)).rejects.toThrow(/Couldn't read this PDF/);
  await expect(check(text)).rejects.toThrow(Anthropic.BadRequestError);
  replies = [[529, error("overloaded_error")]];
  await expect(check(pdf)).rejects.toThrow(Anthropic.OverloadedError);
});
test("an overloaded API is asked again", async () => {
  replies = [[529, error("overloaded_error")], [200, { input_tokens: 5 }]];
  await check(pdf);
  expect(sent).toHaveLength(2);
});
