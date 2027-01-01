import "server-only";
import type { User } from "@supabase/supabase-js";
import { ApiError } from "@/lib/api/errors";
import { createAdminClient } from "@/lib/supabase/admin";
import { announce } from "./announce";
import { findGame } from "./find";
import { withFreshCode } from "./new-code";
import { refusal } from "./refusals";

/** Opens a new lobby with a finished game's settings. Returns its code, or the code of the next game if one is already open. */
export async function playAgain(user: User, rawCode: string): Promise<string> {
  const game = await findGame(rawCode);
  if (!game) throw new ApiError(404, "Game not found.");
  const db = createAdminClient();
  let next = "";
  try {
    await withFreshCode(async (code) => {
      const res = await db.rpc("play_again", { p_game_id: game.id, p_caller: user.id, p_code: code });
      next = res.data;
      return res;
    });
  } catch (e) {
    throw refusal(e as { message: string });
  }
  announce(game.code, "state", {});
  return next;
}
