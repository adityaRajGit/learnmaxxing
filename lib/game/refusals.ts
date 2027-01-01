import "server-only";
import { ApiError } from "@/lib/api/errors";

// The game functions in the database refuse with these codes.
const REFUSALS: Record<string, [number, string]> = {
  game_not_found: [404, "Game not found."],
  game_finishing: [409, "This game is finishing. Wait for the next round."],
  game_full: [409, "This game is full."],
  game_started: [409, "The game has already started."],
  not_host: [403, "Only the host can do that."],
  not_a_player: [403, "Join this game first."],
  player_not_found: [404, "Player not found."],
  host_stays: [409, "The host can't leave the game."],
  topic_not_found: [404, "Topic not found."],
  set_not_found: [404, "Set not found."],
  game_not_finished: [409, "This game isn't over yet."],
  times_up: [409, "Time's up."],
  no_sets: [400, "Tick at least one set."],
  no_playable_questions: [409, "No playable questions in the selected sets."],
};

/** The message to show for a failed game function, or the error itself if it wasn't a refusal. */
export function refusal(error: { code?: string; message: string; details?: string | null }): unknown {
  if (error.code === "23505" && error.message.includes("game_players_nick_uq")) return new ApiError(409, "That name's taken.", "name");
  if (error.message === "bad_question_count") return new ApiError(400, `Pick 1 to ${error.details} questions.`, "questionCount");
  const known = REFUSALS[error.message];
  return known ? new ApiError(...known) : error;
}
