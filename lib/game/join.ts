import "server-only";
import type { User } from "@supabase/supabase-js";
import { ApiError } from "@/lib/api/errors";
import type { JsonBody } from "@/lib/api/host-route";
import { isAvatarCode } from "@/lib/avatar/code";
import { cleanName } from "@/lib/content/names";
import { createAdminClient } from "@/lib/supabase/admin";
import { findGame, findPlayer, type Player } from "./find";

const REFUSALS: Record<string, [number, string]> = {
  game_not_found: [404, "Game not found."],
  game_finishing: [409, "This game is finishing. Wait for the next round."],
  game_full: [409, "This game is full."],
};

/** Adds the caller to a game. Someone already in it gets their row back, whatever they send. */
export async function joinGame(user: User, code: string, body: JsonBody): Promise<{ player: Player; isNew: boolean }> {
  const game = await findGame(code);
  if (!game) throw new ApiError(404, "Game not found.");
  const existing = await findPlayer(game.id, user.id);
  if (existing) return { player: existing, isNew: false };

  const nickname = cleanName(body.nickname, 20, "Nickname");
  if (!isAvatarCode(body.avatar)) throw new ApiError(400, "Pick a valid character.", "avatar");
  const { data, error } = await createAdminClient()
    .rpc("join_game", { p_game_id: game.id, p_user_id: user.id, p_nickname: nickname, p_avatar: body.avatar })
    .select("id, nickname, avatar, joined_at_index, score").single<Player>();
  if (error) {
    if (error.code === "23505" && error.message.includes("game_players_nick_uq")) throw new ApiError(409, "That name's taken.", "name");
    const refusal = REFUSALS[error.message];
    if (refusal) throw new ApiError(...refusal);
    throw error;
  }
  return { player: data, isNew: true };
}
