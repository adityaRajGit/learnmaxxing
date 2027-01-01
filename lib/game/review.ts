import "server-only";
import type { User } from "@supabase/supabase-js";
import { ApiError } from "@/lib/api/errors";
import { createAdminClient } from "@/lib/supabase/admin";
import { findGame } from "./find";
import { refusal } from "./refusals";

export type ReviewQuestion = {
  index: number; text: string; options: string[]; correct_index: number; explanation: string | null;
  /** The caller's own answer. */
  result: "right" | "wrong" | "no_answer" | "joined_later"; choice_index: number | null;
  /** Ids of the players who had it right, out of `could_answer`. */
  right: string[]; could_answer: number;
};

/** Every question of a finished game, for one of its players. The database refuses anyone else, and any game still going. */
export async function loadReview(user: User, code: string): Promise<ReviewQuestion[]> {
  const game = await findGame(code);
  if (!game) throw new ApiError(404, "Game not found.");
  const { data, error } = await createAdminClient().rpc("game_review", { p_game_id: game.id, p_caller: user.id });
  if (error) throw refusal(error);
  return data;
}
