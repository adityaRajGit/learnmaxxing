import "server-only";
import type { User } from "@supabase/supabase-js";
import { ApiError, requireId } from "@/lib/api/errors";
import type { JsonBody } from "@/lib/api/host-route";
import { isAvatarCode } from "@/lib/avatar/code";
import { cleanName } from "@/lib/content/names";
import { createAdminClient } from "@/lib/supabase/admin";
import { announce } from "./announce";
import { findGame } from "./find";
import { refusal } from "./refusals";

/** Runs one lobby function, which checks the caller and that the game hasn't started, then tells everyone. */
async function changeLobby(user: User, rawCode: string, fn: string, args: Record<string, unknown>): Promise<void> {
  const game = await findGame(rawCode);
  if (!game) throw new ApiError(404, "Game not found.");
  const { error } = await createAdminClient().rpc(fn, { p_game_id: game.id, p_caller: user.id, ...args });
  if (error) throw refusal(error);
  announce(game.code, "state", {});
}

function requireChange(...values: unknown[]) {
  if (values.every((v) => v === undefined)) throw new ApiError(400, "Nothing to change.");
}

export async function updateSettings(user: User, code: string, { topicId, setIds, questionCount, timePerQuestionSec: time }: JsonBody) {
  requireChange(topicId, setIds, questionCount, time);
  if (setIds !== undefined && !Array.isArray(setIds)) throw new ApiError(400, "Tick at least one set.", "setIds");
  if (time !== undefined && !(Number.isInteger(time) && (time as number) >= 5 && (time as number) <= 120)) {
    throw new ApiError(400, "Time must be 5 to 120 seconds.", "timePerQuestionSec");
  }
  // The upper limit depends on the pool, so the database checks it.
  if (questionCount !== undefined && !(Number.isInteger(questionCount) && Math.abs(questionCount as number) < 1e6)) {
    throw new ApiError(400, "Questions must be a whole number.", "questionCount");
  }
  await changeLobby(user, code, "update_lobby", {
    p_topic_id: topicId === undefined ? null : requireId(topicId, "Topic"),
    p_set_ids: setIds === undefined ? null : (setIds as unknown[]).map((id) => requireId(id, "Set")),
    p_question_count: questionCount ?? null,
    p_time: time ?? null,
  });
}

export async function updatePlayer(user: User, code: string, { nickname, avatar }: JsonBody) {
  requireChange(nickname, avatar);
  if (avatar !== undefined && !isAvatarCode(avatar)) throw new ApiError(400, "Pick a valid character.", "avatar");
  await changeLobby(user, code, "update_player", {
    p_nickname: nickname === undefined ? null : cleanName(nickname, 20, "Nickname"),
    p_avatar: avatar ?? null,
  });
}

/** The host removes a player, or a player leaves. */
export async function removePlayer(user: User, code: string, playerId: string) {
  await changeLobby(user, code, "remove_player", { p_player_id: requireId(playerId, "Player") });
}
