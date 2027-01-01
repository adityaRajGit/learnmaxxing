import { randomInt } from "node:crypto";
import { GAME_CODE_ALPHABET } from "./code";

export function randomGameCode(): string {
  return Array.from({ length: 6 }, () => GAME_CODE_ALPHABET[randomInt(GAME_CODE_ALPHABET.length)]).join("");
}

type DbError = { code?: string; message: string };

/** Runs `insert` with a fresh code, and again with another one while the code is already taken. Returns the code used. */
export async function withFreshCode(
  insert: (code: string) => PromiseLike<{ error: DbError | null }>,
  generate: () => string = randomGameCode,
): Promise<string> {
  for (let attempt = 1; ; attempt++) {
    const code = generate();
    const { error } = await insert(code);
    if (!error) return code;
    const taken = error.code === "23505" && error.message.includes("games_code_key");
    if (!taken || attempt === 5) throw error;
  }
}
