type Topic = { id: string; name: string; icon: string };
type LobbySet = { id: string; name: string; published: number; drafts: number; ticked: boolean };

/** What the database returns for a game. Contains the correct answer: never send it to a browser. */
export type GameData = {
  server_now: string;
  code: string;
  host_id: string | null;
  status: "lobby" | "starting" | "question" | "reveal" | "finished";
  /** Started, but no phase change for an hour: about to be closed. */
  abandoned: boolean;
  question_count: number;
  time_per_question_sec: number;
  current_index: number | null;
  phase_deadline: string | null;
  /** The open game that follows this one, if the host played again. */
  next_code: string | null;
  topic: Topic | null;
  /** Lobby only: everything the host could pick, including sets they left unticked. */
  sets: LobbySet[];
  topics: Topic[];
  players: {
    id: string; user_id: string | null; nickname: string; avatar: string; joined_at_index: number;
    score: number; correct_count: number; total_response_ms: number;
  }[]; // in join order
  question: { index: number; text: string; options: string[]; correct_index: number; explanation: string | null } | null;
  answers: { player_id: string; choice_index: number; is_correct: boolean; points: number; response_ms: number }[]; // current question only
};

export type Standing = {
  player_id: string; rank: number; score: number;
  /** Places gained (positive) or lost since the last question. Reveal only. */
  rank_change?: number;
  /** Finished only. */
  correct_count?: number; answerable?: number; average_response_ms?: number | null;
};

/** The same for every player, and safe to broadcast in any phase. */
export type PublicState = Pick<GameData, "server_now" | "code" | "status" | "question_count" | "time_per_question_sec" | "current_index" | "phase_deadline"> & {
  players: { id: string; nickname: string; avatar: string; is_host: boolean }[];
  /** `pool` is how many questions the ticked sets have to pick from. */
  settings?: { topic: Topic | null; sets: Pick<LobbySet, "id" | "name" | "published">[]; pool: number; drafts: number };
  question?: { index: number; text: string; options: string[] };
  answered?: string[];
  reveal?: { correct_index: number; explanation: string | null; picks: number[] };
  standings?: Standing[];
  /** Finished only. */
  next_code?: string | null;
};

export type PlayerState = PublicState & {
  /** What the host can pick from. Host only, in the lobby. */
  lobby_options?: Pick<GameData, "topics" | "sets">;
  you: { id: string; is_host: boolean; joined_at_index: number; answer: { choice_index: number; is_correct?: boolean; points?: number } | null };
};

type Total = { id: string; score: number; ms: number };

/** Ranks by score, then response time. Ties keep join order and share a rank. */
function rank(totals: Total[]): (Total & { rank: number })[] {
  const sorted = [...totals].sort((a, b) => b.score - a.score || a.ms - b.ms);
  const ranked: (Total & { rank: number })[] = [];
  sorted.forEach((t, i) => {
    const above = ranked[i - 1];
    ranked.push({ ...t, rank: above && above.score === t.score && above.ms === t.ms ? above.rank : i + 1 });
  });
  return ranked;
}

function standings(data: GameData): Standing[] {
  const after = data.players.map((p) => ({ id: p.id, score: p.score, ms: p.total_response_ms }));
  if (data.status === "finished") {
    const asked = data.current_index === null ? 0 : data.current_index + 1;
    return rank(after).map(({ id, rank, score }) => {
      const p = data.players.find((x) => x.id === id)!;
      return {
        player_id: id, rank, score, correct_count: p.correct_count, answerable: Math.max(0, asked - p.joined_at_index),
        average_response_ms: p.correct_count > 0 ? Math.round(p.total_response_ms / p.correct_count) : null,
      };
    });
  }
  // Stored scores already include answers to the current question, which would show who was right.
  const before = rank(after.map((t) => {
    const answer = data.answers.find((a) => a.player_id === t.id);
    return answer?.is_correct ? { ...t, score: t.score - answer.points, ms: t.ms - answer.response_ms } : t;
  }));
  if (data.status === "question") return before.map(({ id, rank, score }) => ({ player_id: id, rank, score }));
  return rank(after).map(({ id, rank, score }) => ({
    player_id: id, rank, score, rank_change: before.find((b) => b.id === id)!.rank - rank,
  }));
}

/** Builds each phase from named fields only, so new data stays private until it is added here. */
export function publicState(data: GameData): PublicState {
  const { status, question } = data;
  const state: PublicState = {
    server_now: data.server_now, code: data.code, status, question_count: data.question_count,
    time_per_question_sec: data.time_per_question_sec, current_index: data.current_index, phase_deadline: data.phase_deadline,
    players: data.players.map((p) => ({
      id: p.id, nickname: p.nickname, avatar: p.avatar, is_host: p.user_id !== null && p.user_id === data.host_id,
    })),
  };
  if (status === "lobby") {
    const ticked = data.sets.filter((s) => s.ticked);
    const pool = ticked.reduce((n, s) => n + s.published, 0);
    state.settings = {
      topic: data.topic, pool, drafts: ticked.reduce((n, s) => n + s.drafts, 0),
      sets: ticked.map(({ id, name, published }) => ({ id, name, published })),
    };
    state.question_count = Math.min(data.question_count, pool); // questions may have been deleted since the host chose
  }
  if (status === "question" || status === "reveal" || status === "finished") state.standings = standings(data);
  if (status === "finished") state.next_code = data.next_code;
  if (question && (status === "question" || status === "reveal")) {
    state.question = { index: question.index, text: question.text, options: question.options };
  }
  if (status === "question") state.answered = data.answers.map((a) => a.player_id);
  if (question && status === "reveal") {
    state.reveal = {
      correct_index: question.correct_index, explanation: question.explanation,
      picks: question.options.map((_, i) => data.answers.filter((a) => a.choice_index === i).length),
    };
  }
  return state;
}

/** The public state plus the caller's own part, or null if they aren't in the game. */
export function playerState(data: GameData, userId: string): PlayerState | null {
  const me = data.players.find((p) => p.user_id === userId);
  if (!me) return null;
  const mine = data.answers.find((a) => a.player_id === me.id);
  let answer: PlayerState["you"]["answer"] = null;
  if (mine && data.status === "question") answer = { choice_index: mine.choice_index };
  if (mine && data.status === "reveal") answer = { choice_index: mine.choice_index, is_correct: mine.is_correct, points: mine.points };
  const isHost = me.user_id === data.host_id;
  return {
    ...publicState(data),
    ...(isHost && data.status === "lobby" && { lobby_options: { topics: data.topics, sets: data.sets } }),
    you: { id: me.id, is_host: isHost, joined_at_index: me.joined_at_index, answer },
  };
}
