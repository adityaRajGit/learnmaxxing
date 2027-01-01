import { test, expect } from "@playwright/test";
import { admin, apiFor, guestSession, hostSession, newGame } from "./helpers";

test("each phase sends only what players may see", async () => {
  const game = await newGame();
  const url = `/api/games/${game.code}/state`;
  const riya = await apiFor(await hostSession());
  const { player } = (await riya("POST", game.join, { nickname: "Riya", avatar: "3-0-5" })).body;
  const set = async (row: object) => expect((await admin.from("games").update(row).eq("id", game.id)).error).toBeNull();

  const lobby = (await riya("GET", url)).body;
  expect(lobby).toMatchObject({
    code: game.code, status: "lobby", settings: { topic: { name: "Optics" }, sets: [{ name: "Lenses", published: 1 }] },
    players: [{ is_host: true }, { id: player.id, nickname: "Riya", is_host: false }], you: { id: player.id, is_host: false, answer: null },
  });
  expect(Math.abs(Date.parse(lobby.server_now) - Date.now())).toBeLessThan(5000);
  expect((await game.host("GET", url)).body.you.is_host).toBe(true);

  const { error } = await admin.from("game_questions").insert([0, 1].map((index) => ({
    game_id: game.id, index, text: `Snapshot ${index}`, options: ["a", "b", "c", "d"], correct_index: 2, explanation: "Because",
  })));
  expect(error).toBeNull();
  await admin.from("answers").insert({ game_id: game.id, player_id: player.id, question_index: 0, choice_index: 2, is_correct: true, response_ms: 1234, points: 969 });
  await admin.from("game_players").update({ score: 969, correct_count: 1, total_response_ms: 1234 }).eq("id", player.id);

  await set({ status: "question", current_index: 0, question_count: 2 });
  for (const api of [riya, game.host]) {
    const state = (await api("GET", url)).body;
    expect(state).toMatchObject({ question: { index: 0, text: "Snapshot 0" }, answered: [player.id] });
    expect(JSON.stringify(state)).not.toMatch(/correct|Because|969|1234|points|Snapshot 1/);
  }
  expect((await riya("GET", url)).body.you.answer).toEqual({ choice_index: 2 });

  await set({ status: "reveal" });
  const reveal = (await riya("GET", url)).body;
  expect(reveal).toMatchObject({
    reveal: { correct_index: 2, explanation: "Because", picks: [0, 0, 1, 0] }, you: { answer: { is_correct: true, points: 969 } },
    standings: [{ player_id: player.id, rank: 1, score: 969, rank_change: 0 }, { rank: 2, rank_change: -1 }],
  });
  expect(JSON.stringify(reveal)).not.toContain("Snapshot 1");
});

test("people who aren't in the game get no game data", async () => {
  const game = await newGame();
  const url = `/api/games/${game.code}/state`;
  const outsider = await apiFor(await guestSession());
  expect(await outsider("GET", url)).toEqual({ status: 403, body: { error: "Join this game first." } });
  expect((await (await apiFor())("GET", url)).status).toBe(401);
  expect(await outsider("GET", "/api/games/222222/state")).toEqual({ status: 404, body: { error: "Game not found." } });
});
