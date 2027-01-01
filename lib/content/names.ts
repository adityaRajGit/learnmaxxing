import { ApiError } from "@/lib/api/errors";

export const TOPIC_NAME_MAX = 60;
export const SET_NAME_MAX = 100;
export const DEFAULT_ICON = "book";

/** Trims a name and checks its length the way Postgres counts it (an emoji is one character). */
export function cleanName(value: unknown, max: number, what: string): string {
  const name = typeof value === "string" ? value.trim() : "";
  const length = [...name].length;
  if (length < 1 || length > max || name.includes("\0")) {
    throw new ApiError(400, `${what} must be 1–${max} characters.`, "name");
  }
  return name;
}

export function cleanIcon(value: unknown): string {
  if (typeof value !== "string" || !/^[a-z0-9-]{1,40}$/.test(value)) throw new ApiError(400, "Pick an icon from the list.", "icon");
  return value;
}
