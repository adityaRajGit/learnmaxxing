import "server-only";
import type { User } from "@supabase/supabase-js";
import { ApiError } from "@/lib/api/errors";
import { createAdminClient } from "@/lib/supabase/admin";
import { announce } from "./announce";
import { findGame } from "./find";
import { refusal } from "./refusals";

/**
 * Runs a database function that changes a game, then tells everyone. The function checks the caller and the phase.
 * It may return false for "nothing changed", which isn't announced.
 */
export async function changeGame(user: User, rawCode: string, fn: string, args: Record<string, unknown> = {}): Promise<boolean> {
  const game = await findGame(rawCode);
  if (!game) throw new ApiError(404, "Game not found.");
  const { data, error } = await createAdminClient().rpc(fn, { p_game_id: game.id, p_caller: user.id, ...args });
  if (error) throw refusal(error);
  const changed = data !== false;
  if (changed) announce(game.code, "state", {});
  return changed;
}
