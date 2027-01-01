import { test, expect } from "@playwright/test";
import { admin, apiFor, hostSession, newGame } from "./helpers";

type Api = Awaited<ReturnType<typeof apiFor>>;
const CORRECT = 2;

/** A game with three players on question 0 of 3, with the clock under the test's control. */
async function setup() {
  const game = await newGame();
  const url = `/api/games/${game.code}`;
  const [ann, ben] = await Promise.all(["Ann", "Ben"].map(async (nickname) => {
    const api = await apiFor(await hostSession());
    const { player } = (await api("POST", game.join, { nickname, avatar: "1-1-1" })).body;
    return { api, id: player.id as string };
  }));
  const { error } = await admin.from("game_questions").insert([0, 1, 2].map((index) => (
    { game_id: game.id, index, text: `Q${index}`, options: ["a", "b", "c", "d"], correct_index: CORRECT, explanation: "Because" })));
  expect(error).toBeNull();
  const question = async (index: number, ms = 0) => {
    const started = Date.now() - ms;
    const row = { status: "question", current_index: index, question_count: 3, phase_started_at: new Date(started).toISOString(), phase_deadline: new Date(started + 20_000).toISOString() };
    expect((await admin.from("games").update(row).eq("id", game.id)).error).toBeNull();
  };
  const answer = (who: Api, question_index: unknown, choice_index: unknown) => who("POST", `${url}/answer`, { question_index, choice_index });
  const score = async (id: string) => (await admin.from("game_players").select("score, correct_count").eq("id", id).single()).data!;
  const state = async (who: Api) => (await who("GET", `${url}/state`)).body;
  return { ...game, url, ann, ben, question, answer, score, state };
}

test("faster correct answers score more, and nobody learns who was right before the reveal", async () => {
  const { host, ann, ben, question, answer, score, state } = await setup();
  await question(0);
  expect(await answer(ann.api, 0, CORRECT)).toEqual({ status: 200, body: { choice_index: CORRECT } });
  await question(0, 19_000);
  expect(await answer(ben.api, 0, CORRECT)).toEqual({ status: 200, body: { choice_index: CORRECT } });
  const [fast, slow] = [await score(ann.id), await score(ben.id)];
  expect(fast.score).toBeGreaterThan(900);
  expect(slow.score).toBeGreaterThanOrEqual(500);
  expect(slow.score).toBeLessThan(530);

  const during = await state(ann.api);
  expect(during).toMatchObject({ status: "question", answered: [ann.id, ben.id], you: { answer: { choice_index: CORRECT } } });
  expect(during.standings.map((s: { score: number }) => s.score)).toEqual([0, 0, 0]);
  expect(JSON.stringify(during)).not.toMatch(/correct|points|Because/);

  expect(await answer(host, 0, 0)).toEqual({ status: 200, body: { choice_index: 0 } }); // the last one, and wrong
  expect(await state(ben.api)).toMatchObject({
    status: "reveal", reveal: { correct_index: CORRECT, picks: [1, 0, 2, 0] },
    you: { answer: { is_correct: true, points: slow.score } }, standings: [{ player_id: ann.id, score: fast.score }, { player_id: ben.id }, { score: 0 }],
  });
});

test("the same answer sent many times counts once, and the first choice stays", async () => {
  const { ann, question, answer, score } = await setup();
  await question(0);
  const results = await Promise.all([CORRECT, CORRECT, CORRECT, CORRECT, CORRECT].map((choice) => answer(ann.api, 0, choice)));
  for (const r of results) expect(r).toEqual({ status: 200, body: { choice_index: CORRECT } });
  const once = await score(ann.id);
  expect(once.correct_count).toBe(1);
  expect(once.score).toBeLessThanOrEqual(1000);
  expect(await answer(ann.api, 0, 1)).toEqual({ status: 200, body: { choice_index: CORRECT } });
  expect(await score(ann.id)).toEqual(once);
});

test("the last answers arriving together cause one reveal, and each answer is announced", async () => {
  const { code, host, ann, ben, question, answer, state } = await setup();
  const messages: [string, unknown][] = [];
  const channel = admin.channel(`game:${code}`);
  await new Promise<void>((resolve, reject) => channel
    .on("broadcast", { event: "*" }, ({ event, payload }) => messages.push([event, payload]))
    .subscribe((status) => { if (status === "SUBSCRIBED") resolve(); else reject(new Error(status)); }));
  for (const index of [0, 1, 2]) {
    messages.length = 0;
    await question(index);
    await Promise.all([answer(host, index, 0), answer(ann.api, index, CORRECT), answer(ben.api, index, CORRECT)]);
    expect(await state(ann.api)).toMatchObject({ status: "reveal", current_index: index });
    await expect.poll(() => messages.map(([event]) => event).sort()).toEqual(["answered", "answered", "state"]);
    for (const [event, payload] of messages) {
      if (event === "answered") expect(payload).toMatchObject({ question_index: index, player_id: expect.any(String) });
      expect(JSON.stringify(payload)).not.toMatch(/correct|points|choice/);
    }
  }
  await admin.removeChannel(channel);
});

test("late, wrong and outside answers are refused", async () => {
  const { ann, ben, question, answer, score } = await setup();
  const late = { status: 409, body: { error: "Time's up." } };
  expect(await answer(ann.api, 0, CORRECT)).toMatchObject(late); // still in the lobby
  await question(1, 20_600);
  expect(await answer(ann.api, 1, CORRECT)).toMatchObject(late);
  await question(1);
  for (const index of [0, 2, -1]) expect(await answer(ann.api, index, CORRECT)).toMatchObject(late);
  for (const choice of [4, -1, 1.5, "2", null, undefined]) {
    expect(await answer(ben.api, 1, choice)).toMatchObject({ status: 400, body: { error: "Pick one of the four answers." } });
  }
  expect((await answer(ben.api, "1", 2)).status).toBe(400);
  const outsider = await apiFor(await hostSession());
  expect(await answer(outsider, 1, CORRECT)).toMatchObject({ status: 403, body: { error: "Join this game first." } });
  expect((await answer(await apiFor(), 1, CORRECT)).status).toBe(401);
  expect((await ann.api("POST", "/api/games/222222/answer", { question_index: 0, choice_index: 0 })).status).toBe(404);
  expect(await score(ann.id)).toEqual({ score: 0, correct_count: 0 });
});
