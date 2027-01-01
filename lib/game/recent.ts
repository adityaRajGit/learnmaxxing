import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";
import type { Game } from "./find";

export type RecentGame = {
  code: string; status: Game["status"]; played_at: string;
  /** Null if the topic was deleted. */
  topic_name: string | null; topic_icon: string | null;
  /** Everyone in first place. Empty until the game is over, or if nobody scored. */
  winners: { nickname: string; avatar: string }[];
};

/** The last 20 games this user hosted or joined. */
export async function getRecentGames(userId: string): Promise<RecentGame[]> {
  const { data, error } = await createAdminClient().rpc("recent_games", { p_user_id: userId });
  if (error) throw error;
  return data;
}
