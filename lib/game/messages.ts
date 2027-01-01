/** One public channel per game. Anyone with the code can read it and send on it, so never trust or put game data here. */
export const gameChannel = (code: string) => `game:${code}`;

export type GameMessages = {
  /** Something changed: fetch the state. */
  state: Record<string, never>;
  answered: { question_index: number; player_id: string };
  next_game: { code: string };
};
