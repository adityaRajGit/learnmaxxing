import "server-only";
import { ApiError } from "@/lib/api/errors";
import { createAdminClient } from "@/lib/supabase/admin";
import { isValidGameCode, normalizeGameCode } from "./code";
import { closeAbandonedGame } from "./find";
import { playerState, type GameData, type PlayerState } from "./state";

/** Raw game data, including the correct answer. Pass it through lib/game/state.ts before sending anything. */
export async function loadGameData(rawCode: string): Promise<GameData> {
  const code = normalizeGameCode(rawCode);
  if (!isValidGameCode(code)) throw new ApiError(404, "Game not found.");
  const { data, error } = await createAdminClient().rpc("game_data", { p_code: code });
  if (error) throw error;
  if (!data) throw new ApiError(404, "Game not found.");
  if (!(data as GameData).abandoned) return data as GameData;
  await closeAbandonedGame(code);
  return loadGameData(code);
}

export async function loadPlayerState(code: string, userId: string): Promise<PlayerState> {
  const state = playerState(await loadGameData(code), userId);
  if (!state) throw new ApiError(403, "Join this game first.");
  return state;
}
