import { playerState, publicState, type GameData } from "./state";

const player = (id: string, score: number, ms: number, more = {}) =>
  ({ id, user_id: `user-${id}`, nickname: id, avatar: "1-1-1", joined_at_index: 0, score, correct_count: 1, total_response_ms: ms, ...more });

const optics = { id: "t1", name: "Optics", icon: "atom" };

// Before this question: Ann 900, Ben 800, Cat 800 (slower). Ben was right (+700), Ann was wrong, Cat hasn't answered.
const data = (more: Partial<GameData> = {}): GameData => ({
  server_now: "2027-01-01T00:00:00Z", code: "K7Q2PX", host_id: "user-Ann", status: "question", abandoned: false, question_count: 3,
  time_per_question_sec: 20, current_index: 1, phase_deadline: "2027-01-01T00:00:10Z", next_code: null,
  topic: optics, topics: [optics], sets: [
    { id: "s1", name: "Lenses", published: 3, drafts: 2, ticked: true }, { id: "s2", name: "Private notes", published: 9, drafts: 1, ticked: false },
  ],
  players: [player("Ann", 900, 4000), player("Ben", 1500, 8000), player("Cat", 800, 9000)],
  question: { index: 1, text: "Which lens?", options: ["a", "b", "c", "d"], correct_index: 2, explanation: "SECRET because" },
  answers: [
    { player_id: "Ann", choice_index: 0, is_correct: false, points: 0, response_ms: 1000 },
    { player_id: "Ben", choice_index: 2, is_correct: true, points: 700, response_ms: 6000 },
  ],
  ...more,
});
const order = (d: GameData) => publicState(d).standings!.map((s) => [s.player_id, s.rank, s.score]);

test("nothing in a question gives the answer away", () => {
  const state = playerState(data(), "user-Ben")!;
  const json = JSON.stringify(state);
  for (const secret of ["correct", "SECRET", "points", "700", "1500", "response_ms", "rank_change", "user-"]) expect(json).not.toContain(secret);
  expect(state.you.answer).toEqual({ choice_index: 2 });
  expect(state.answered).toEqual(["Ann", "Ben"]);
  expect(order(data())).toEqual([["Ann", 1, 900], ["Ben", 2, 800], ["Cat", 3, 800]]);
});
test("the question state is the same whoever was right", () => {
  const swapped = data({
    players: [player("Ann", 1600, 5000), player("Ben", 800, 2000), player("Cat", 800, 9000)],
    answers: [
      { player_id: "Ann", choice_index: 0, is_correct: true, points: 700, response_ms: 1000 },
      { player_id: "Ben", choice_index: 2, is_correct: false, points: 0, response_ms: 6000 },
    ],
  });
  expect(publicState(swapped)).toEqual(publicState(data()));
});
test("the question only appears once its phase starts", () => {
  for (const status of ["lobby", "starting"] as const) {
    const json = JSON.stringify(playerState(data({ status }), "user-Ann"));
    for (const secret of ["Which lens", "correct", "SECRET", "standings", "answered"]) expect(json).not.toContain(secret);
  }
  expect(publicState(data({ status: "lobby" })).settings).toEqual({ topic: optics, sets: [{ id: "s1", name: "Lenses", published: 3 }], pool: 3, drafts: 2 });
  expect(publicState(data({ status: "starting" })).settings).toBeUndefined();
});
test("the reveal shows the answer, picks, own result and rank changes", () => {
  const state = playerState(data({ status: "reveal" }), "user-Ben")!;
  expect(state.reveal).toEqual({ correct_index: 2, explanation: "SECRET because", picks: [1, 0, 1, 0] });
  expect(state.you).toMatchObject({ is_host: false, answer: { choice_index: 2, is_correct: true, points: 700 } });
  expect(state.standings).toEqual([
    { player_id: "Ben", rank: 1, score: 1500, rank_change: 1 },
    { player_id: "Ann", rank: 2, score: 900, rank_change: -1 },
    { player_id: "Cat", rank: 3, score: 800, rank_change: 0 },
  ]);
  expect(playerState(data({ status: "reveal" }), "user-Cat")!.you.answer).toBeNull();
});
test("equal score and time share a rank, in join order", () => {
  const players = [player("Ann", 500, 10), player("Ben", 900, 20), player("Cat", 900, 10), player("Dan", 500, 10), player("Eve", 0, 0)];
  expect(order(data({ players, answers: [] }))).toEqual([["Cat", 1, 900], ["Ben", 2, 900], ["Ann", 3, 500], ["Dan", 3, 500], ["Eve", 5, 0]]);
});
test("final standings count only questions a player could answer", () => {
  const players = [player("Ann", 900, 4000, { correct_count: 2 }), player("Ben", 0, 0, { correct_count: 0, joined_at_index: 1 }), player("Cat", 0, 0, { correct_count: 0, joined_at_index: 2 })];
  expect(publicState(data({ status: "finished", players })).standings).toMatchObject([
    { player_id: "Ann", correct_count: 2, answerable: 2, average_response_ms: 2000 },
    { player_id: "Ben", answerable: 1, average_response_ms: null },
    { player_id: "Cat", answerable: 0 },
  ]);
  expect(publicState(data({ status: "finished", current_index: null, question: null, answers: [] })).standings![0].answerable).toBe(0);
});
test("a finished game points to the next one", () => {
  expect(publicState(data({ status: "finished", next_code: "ABCDEF" })).next_code).toBe("ABCDEF");
  expect(publicState(data({ status: "reveal", next_code: "ABCDEF" }))).not.toHaveProperty("next_code");
});
test("outsiders get nothing, and a deleted host isn't matched to deleted players", () => {
  expect(playerState(data(), "user-Zed")).toBeNull();
  const orphaned = publicState(data({ host_id: null, players: [player("Ann", 0, 0, { user_id: null })] }));
  expect(orphaned.players[0].is_host).toBe(false);
});
test("only the host sees the sets they left unticked, and only in the lobby", () => {
  const lobby = data({ status: "lobby" });
  expect(playerState(lobby, "user-Ann")!.lobby_options).toEqual({ topics: [optics], sets: lobby.sets });
  expect(JSON.stringify(playerState(lobby, "user-Ben"))).not.toMatch(/Private notes|lobby_options/);
  expect(playerState(data(), "user-Ann")!.lobby_options).toBeUndefined();
});
test("the question count shrinks with the pool, in the lobby only", () => {
  expect(publicState(data({ status: "lobby", question_count: 10 })).question_count).toBe(3);
  expect(publicState(data({ status: "lobby", sets: [] })).question_count).toBe(0);
  expect(publicState(data({ status: "starting", question_count: 10, sets: [] })).question_count).toBe(10);
});
