import "server-only";
import Anthropic from "@anthropic-ai/sdk";
import { FileError, TOO_LARGE, type FileContent } from "./read-file";

export const MODEL = "claude-haiku-5-5";
/** Above this, Claude Haiku costs 5 times as much. About 40 to 50 PDF pages, or 150 pages of text. */
export const MAX_INPUT_TOKENS = 100_000;
/** No language needs this many characters for 100K tokens, so there is no point in asking. */
const MAX_CHARACTERS = 5_000_000;

/** Reads ANTHROPIC_API_KEY, or the sign-in from `ant auth login`. Retries twice by itself. */
export const claude = () => new Anthropic();

export function documentBlock(content: FileContent): Anthropic.DocumentBlockParam {
  if (content.kind === "pdf") return { type: "document", source: { type: "base64", media_type: "application/pdf", data: content.base64 } };
  return { type: "document", source: { type: "text", media_type: "text/plain", data: content.text } };
}

/** Refuses a request that is too large. Counting is free, so this comes before anything that costs money. */
export async function checkSize(content: FileContent, request: Anthropic.MessageCountTokensParams, signal?: AbortSignal): Promise<void> {
  if (content.kind === "text" && content.text.length > MAX_CHARACTERS) throw new FileError(TOO_LARGE);
  let tokens: number;
  try {
    tokens = (await claude().messages.countTokens(request, { signal })).input_tokens;
  } catch (e) {
    if (e instanceof Anthropic.ContentTooLargeError) throw new FileError(TOO_LARGE);
    if (e instanceof Anthropic.BadRequestError && content.kind === "pdf") {
      console.error(e);
      throw new FileError("Couldn't read this PDF. It may be damaged, locked with a password, or longer than 600 pages.");
    }
    throw e;
  }
  if (tokens > MAX_INPUT_TOKENS) throw new FileError(TOO_LARGE);
}
