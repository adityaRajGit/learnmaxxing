import "server-only";
import type { User } from "@supabase/supabase-js";
import { ApiError } from "@/lib/api/errors";
import type { JsonBody } from "@/lib/api/host-route";
import { changeGame } from "./change";

export const startGame = (user: User, code: string) => changeGame(user, code, "start_game");
export const endGame = (user: User, code: string) => changeGame(user, code, "end_game");

/** Moves on from the phase the caller sees, if it is time. Safe to call early, late or many times at once. */
export async function advanceGame(user: User, code: string, { status, index }: JsonBody): Promise<boolean> {
  const validIndex = status === "starting" ? index === null : Number.isInteger(index) && Math.abs(index as number) < 1e6;
  if (!["starting", "question", "reveal"].includes(status as string) || !validIndex) throw new ApiError(400, "Send the phase you see.");
  return changeGame(user, code, "advance_game", { p_status: status, p_index: index });
}
