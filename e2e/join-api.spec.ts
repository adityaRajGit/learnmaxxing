import { test, expect } from "@playwright/test";
import { admin, apiFor, guestSession, hostSession } from "./helpers";

async function newGame() {
  const api = await apiFor(await hostSession());
  const { topic } = (await api("POST", "/api/topics", { name: "Optics" })).body;
  const { set } = (await api("POST", "/api/sets", { topicId: topic.id, name: "Lenses" })).body;
  await api("POST", `/api/sets/${set.id}/questions`, { text: "Q?", options: ["a", "b", "c", "d"], correctIndex: 0 });
  const { code } = (await api("POST", "/api/games", { topicId: topic.id })).body as { code: string };
  const { data } = await admin.from("games").select("id").eq("code", code).single();
  return { code, id: data!.id as string, host: api, join: `/api/games/${code}/join` };
}

test("a guest joins, comes back to the same player, and names are unique", async () => {
  const game = await newGame();
  const guest = await apiFor(await guestSession());
  const first = await guest("POST", game.join, { nickname: "  Riya ", avatar: "3-0-5" });
  expect(first).toMatchObject({ status: 201, body: { player: { nickname: "Riya", avatar: "3-0-5", joined_at_index: 0, score: 0 } } });
  expect(await guest("POST", `/api/games/${game.code.toLowerCase()}/join`, { nickname: "Someone else", avatar: "0-0-0" }))
    .toEqual({ status: 200, body: first.body });
  expect((await game.host("POST", game.join, {})).status).toBe(200); // the host is already in

  const other = await apiFor(await hostSession());
  expect(await other("POST", game.join, { nickname: "RIYA", avatar: "1-1-1" })).toMatchObject({ status: 409, body: { error: "That name's taken." } });
  expect((await other("POST", game.join, { nickname: "Sam", avatar: "1-1-1" })).status).toBe(201);
});

test("bad input, unknown codes and missing sessions are refused", async () => {
  const game = await newGame();
  const api = await apiFor(await hostSession());
  expect(await api("POST", game.join, { nickname: "Sam", avatar: "9-0-0" })).toMatchObject({ status: 400, body: { error: "Pick a valid character." } });
  for (const nickname of ["", "   ", "x".repeat(21), 5, undefined]) {
    expect(await api("POST", game.join, { nickname, avatar: "1-1-1" })).toMatchObject({ status: 400, body: { error: "Nickname must be 1–20 characters." } });
  }
  expect(await api("POST", "/api/games/222222/join", { nickname: "Sam", avatar: "1-1-1" })).toMatchObject({ status: 404, body: { error: "Game not found." } });
  expect((await (await apiFor())("POST", game.join, { nickname: "Sam", avatar: "1-1-1" })).status).toBe(401);
});

test("late joiners start at the current question, until the last reveal", async () => {
  const game = await newGame();
  const set = (status: string, current_index: number) => admin.from("games").update({ status, current_index, question_count: 10 }).eq("id", game.id);
  const [late, tooLate] = await Promise.all([hostSession(), hostSession()].map(async (s) => apiFor(await s)));
  await set("question", 3);
  expect(await late("POST", game.join, { nickname: "Late", avatar: "1-1-1" })).toMatchObject({ status: 201, body: { player: { joined_at_index: 3, score: 0 } } });
  await set("reveal", 9);
  expect(await tooLate("POST", game.join, { nickname: "Later", avatar: "1-1-1" }))
    .toMatchObject({ status: 409, body: { error: "This game is finishing. Wait for the next round." } });
  expect((await late("POST", game.join, {})).status).toBe(200);
});

test("only one of several people racing for the 50th place gets it", async () => {
  const game = await newGame();
  const { error } = await admin.from("game_players").insert(
    Array.from({ length: 48 }, (_, i) => ({ game_id: game.id, nickname: `Player ${i}`, avatar: "1-1-1" })));
  expect(error).toBeNull();
  const racers = await Promise.all([1, 2, 3, 4].map(async () => apiFor(await hostSession())));
  const results = await Promise.all(racers.map((api, i) => api("POST", game.join, { nickname: `Racer ${i}`, avatar: "1-1-1" })));
  expect(results.map((r) => r.status).sort()).toEqual([201, 409, 409, 409]);
  expect(results.find((r) => r.status === 409)!.body.error).toBe("This game is full.");
  const { count } = await admin.from("game_players").select("id", { count: "exact", head: true }).eq("game_id", game.id);
  expect(count).toBe(50);
});
