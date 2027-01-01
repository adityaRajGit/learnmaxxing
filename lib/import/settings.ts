import { ApiError } from "@/lib/api/errors";
import type { JsonBody } from "@/lib/api/host-route";
import { COUNT, DIFFICULTIES, INSTRUCTIONS_MAX, type ImportSettings } from "./rules";

/** Reads the settings of an import. Missing ones get their default. */
export function readSettings(body: JsonBody): ImportSettings {
  const { count = COUNT.default, difficulty = "medium", instructions = "" } = body;
  if (typeof count !== "number" || !Number.isInteger(count) || count < COUNT.min || count > COUNT.max) {
    throw new ApiError(400, `Choose ${COUNT.min} to ${COUNT.max} questions.`, "count");
  }
  const level = DIFFICULTIES.find((d) => d === difficulty);
  if (!level) throw new ApiError(400, "Difficulty must be easy, medium or hard.", "difficulty");
  const text = typeof instructions === "string" ? instructions.trim() : null;
  if (text === null || [...text].length > INSTRUCTIONS_MAX || text.includes("\0")) {
    throw new ApiError(400, `Instructions can be up to ${INSTRUCTIONS_MAX} characters.`, "instructions");
  }
  return { count, difficulty: level, instructions: text };
}
