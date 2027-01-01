import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";
import { isValidGameCode, normalizeGameCode } from "./code";

export type Game = {
  id: string; code: string; host_id: string | null; question_count: number;
  status: "lobby" | "starting" | "question" | "reveal" | "finished"; current_index: number | null;
};
export type Player = { id: string; nickname: string; avatar: string; joined_at_index: number; score: number };

// Browsers can't read game tables, so these use the service role. Callers decide what to pass on.

export async function findGame(rawCode: string): Promise<Game | null> {
  const code = normalizeGameCode(rawCode);
  if (!isValidGameCode(code)) return null;
  const db = createAdminClient();
  const read = async () => {
    const { data, error } = await db.from("games")
      .select("id, code, host_id, question_count, status, current_index, last_activity_at").eq("code", code)
      .maybeSingle<Game & { last_activity_at: string }>();
    if (error) throw error;
    return data;
  };
  const game = await read();
  const idle = game && !["lobby", "finished"].includes(game.status) && Date.now() - Date.parse(game.last_activity_at) > 60 * 60_000;
  if (!idle) return game;
  await closeAbandonedGame(code);
  return read();
}

/** Finishes a started game that had no phase change for an hour. The database checks that again with its own clock. */
export async function closeAbandonedGame(code: string): Promise<void> {
  const { error } = await createAdminClient().rpc("close_abandoned_game", { p_code: code });
  if (error) throw error;
}

export async function findPlayer(gameId: string, userId: string): Promise<Player | null> {
  const { data, error } = await createAdminClient().from("game_players")
    .select("id, nickname, avatar, joined_at_index, score").eq("game_id", gameId).eq("user_id", userId).maybeSingle<Player>();
  if (error) throw error;
  return data;
}

/** Joining closes when the last question's reveal begins. `join_game` in the database makes the final decision. */
export function isJoinable(game: Game): boolean {
  return game.status !== "finished" && !(game.status === "reveal" && (game.current_index ?? 0) >= game.question_count - 1);
}
