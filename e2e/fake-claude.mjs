// Stands in for the Claude API in browser tests, so they cost nothing and always get the same answers.
// The app finds it through ANTHROPIC_BASE_URL. An import's instructions choose what it does, for example "test: refusal".
import { createServer } from "node:http";

const PORT = 54399;

/** What this API would reject too. Returns what's wrong, or null. */
function problem(path, body, headers) {
  const content = body.messages?.[0]?.content ?? [];
  const [document, task] = content;
  if (!headers.authorization && !headers["x-api-key"]) return "no key";
  if (body.model !== "claude-haiku-5-5") return "model";
  if (path.endsWith("/count_tokens") && content.length === 1 && content[0].type === "text") return null; // the app's check without the document
  if (document?.type !== "document" || task?.type !== "text") return "content";
  if (document.source.media_type !== { base64: "application/pdf", text: "text/plain" }[document.source.type]) return "media type";
  if (document.source.type === "base64" && !Buffer.from(document.source.data, "base64").includes("%%EOF")) return "not a PDF";
  if (body.output_config?.format?.type !== "json_schema") return "format";
  return null;
}

const question = (n, quote) => ({
  text: `Generated question ${n}?`, options: [`Right ${n}`, `Wrong ${n}a`, `Wrong ${n}b`, `Wrong ${n}c`], correct: 0,
  explanation: `Explanation ${n}.`, source_quote: quote,
});

async function answer(path, body) {
  const { text: task } = body.messages[0].content.at(-1);
  const scenario = /test: (\S+)/.exec(task)?.[1];
  // The real one refuses the free count too.
  if (scenario === "no-credit") return [400, { type: "error", error: { type: "invalid_request_error", message: "Your credit balance is too low" } }];
  if (path.endsWith("/count_tokens")) return [200, { input_tokens: scenario === "too-large" ? 100_001 : 1000 }];

  const [document] = body.messages[0].content;
  const count = Number(/Write (\d+) questions/.exec(task)[1]);
  const quote = document.source.type === "text" ? document.source.data.split("\n")[0] : "From the PDF.";
  let questions = Array.from({ length: count }, (_, i) => question(i + 1, quote));
  if (scenario === "outage") return [529, { type: "error", error: { type: "overloaded_error", message: "Overloaded" } }];
  if (scenario === "slow") await new Promise((done) => setTimeout(done, 4000));
  if (scenario === "partial") questions = questions.map((q, i) => (i === 0 ? { ...q, options: ["a", "b"] } : i === 1 ? questions[2] : q));
  if (scenario === "unusable") questions = questions.map((q) => ({ ...q, correct: 7 }));
  const stop_reason = { refusal: "refusal", "too-long": "max_tokens" }[scenario] ?? "end_turn";
  const text = JSON.stringify({ questions });
  const content = stop_reason === "refusal" ? [] : [{ type: "thinking", thinking: "", signature: "x" }, { type: "text", text: stop_reason === "end_turn" ? text : text.slice(0, 200) }];
  return [200, { id: "msg_test", type: "message", role: "assistant", model: body.model, content, stop_reason, stop_sequence: null, usage: { input_tokens: 1000, output_tokens: 200 } }];
}

createServer(async (request, response) => {
  let body = "";
  for await (const chunk of request) body += chunk;
  const { pathname } = new URL(request.url, "http://localhost");
  const send = (status, json) => response.writeHead(status, { "content-type": "application/json", "retry-after-ms": "1" }).end(JSON.stringify(json));
  if (request.method === "GET") return send(200, { ok: true });
  const json = JSON.parse(body);
  const wrong = problem(pathname, json, request.headers);
  if (wrong) console.log("rejected:", wrong);
  send(...(wrong ? [400, { type: "error", error: { type: "invalid_request_error", message: wrong } }] : await answer(pathname, json)));
}).listen(PORT, "127.0.0.1", () => console.log(`Fake Claude on http://127.0.0.1:${PORT}`));
