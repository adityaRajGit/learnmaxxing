import "server-only";
import type { User } from "@supabase/supabase-js";
import { ApiError } from "@/lib/api/errors";
import type { JsonBody } from "@/lib/api/host-route";
import { createAdminClient } from "@/lib/supabase/admin";
import { announce } from "./announce";
import { findGame } from "./find";
import { refusal } from "./refusals";

type Stored = { choice_index: number; player_id: string; is_new: boolean; ended: boolean };

/** Locks in an answer and returns the locked choice: the first one, if the player already answered. */
export async function submitAnswer(user: User, code: string, { question_index: index, choice_index: choice }: JsonBody): Promise<number> {
  if (!Number.isInteger(choice) || (choice as number) < 0 || (choice as number) > 3) throw new ApiError(400, "Pick one of the four answers.");
  if (!Number.isInteger(index) || Math.abs(index as number) > 1e6) throw new ApiError(400, "Send the question you see.");
  const game = await findGame(code);
  if (!game) throw new ApiError(404, "Game not found.");
  const { data, error } = await createAdminClient()
    .rpc("submit_answer", { p_game_id: game.id, p_caller: user.id, p_index: index, p_choice: choice }).single<Stored>();
  if (error) throw refusal(error);
  if (data.ended) announce(game.code, "state", {});
  else if (data.is_new) announce(game.code, "answered", { question_index: index as number, player_id: data.player_id });
  return data.choice_index;
}
