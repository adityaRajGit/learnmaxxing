import { test, expect } from "@playwright/test";
import { admin, apiFor, hostSession, newGame } from "./helpers";

type Api = Awaited<ReturnType<typeof apiFor>>;
const question = (n: number) => ({ text: `Q${n}?`, options: ["a", "b", "c", "d"], correctIndex: 0 });

async function addSet(host: Api, topicId: string, name: string, questions: number): Promise<string> {
  const { set } = (await host("POST", "/api/sets", { topicId, name })).body;
  for (let i = 0; i < questions; i++) expect((await host("POST", `/api/sets/${set.id}/questions`, question(i))).status).toBe(201);
  return set.id;
}

/** A game with a second player in it. */
async function lobby() {
  const game = await newGame();
  const url = `/api/games/${game.code}`;
  const ben = await apiFor(await hostSession());
  const { player } = (await ben("POST", game.join, { nickname: "Ben", avatar: "1-1-1" })).body;
  const state = async (api: Api = game.host) => (await api("GET", `${url}/state`)).body;
  return { ...game, url, ben, benId: player.id as string, state };
}

test("the host changes the topic, sets, question count and time, and everyone sees it", async () => {
  const { host, url, ben, state } = await lobby();
  const { settings: { topic, sets: [lenses] } } = await state();
  const mirrors = await addSet(host, topic.id, "Mirrors", 3);
  expect((await state()).lobby_options.sets).toMatchObject([{ name: "Lenses", ticked: true }, { name: "Mirrors", published: 3, ticked: false }]);

  expect(await host("PATCH", url, { setIds: [lenses.id, mirrors], questionCount: 4, timePerQuestionSec: 45 })).toEqual({ status: 204, body: null });
  const seen = await state(ben);
  expect(seen).toMatchObject({ question_count: 4, time_per_question_sec: 45, settings: { pool: 4, drafts: 0, sets: [{ name: "Lenses" }, { name: "Mirrors" }] } });
  expect(seen.lobby_options).toBeUndefined();

  await host("PATCH", url, { setIds: [mirrors] });
  expect(await state(ben)).toMatchObject({ question_count: 3, settings: { pool: 3, sets: [{ id: mirrors }] } });
  expect(JSON.stringify(await state(ben))).not.toContain("Lenses");

  const { topic: waves } = (await host("POST", "/api/topics", { name: "Waves" })).body;
  expect(await host("PATCH", url, { topicId: waves.id })).toMatchObject({ status: 409, body: { error: "No playable questions in the selected sets." } });
  await addSet(host, waves.id, "Sound", 2);
  expect((await state()).lobby_options.topics).toContainEqual(expect.objectContaining({ id: waves.id, name: "Waves" }));
  await host("PATCH", url, { topicId: waves.id });
  expect(await state(ben)).toMatchObject({ question_count: 2, time_per_question_sec: 45, settings: { topic: { name: "Waves" }, sets: [{ name: "Sound" }] } });
});

test("deleting a set while the lobby is open lowers the pool and the question count", async () => {
  const { host, url, ben, state } = await lobby();
  const { settings: { topic, sets: [lenses] } } = await state();
  const mirrors = await addSet(host, topic.id, "Mirrors", 2);
  await host("PATCH", url, { setIds: [lenses.id, mirrors], questionCount: 3 });
  expect((await host("DELETE", `/api/sets/${mirrors}`)).status).toBe(204);
  expect(await state(ben)).toMatchObject({ question_count: 1, settings: { pool: 1, sets: [{ name: "Lenses" }] } });
  await host("DELETE", `/api/sets/${lenses.id}`);
  expect(await state(ben)).toMatchObject({ question_count: 0, settings: { pool: 0, sets: [] } });
});

test("wrong settings are refused and change nothing", async () => {
  const { host, url, state } = await lobby();
  const before = (await state()).settings;
  const refused: [object, number, string][] = [
    [{}, 400, "Nothing to change."],
    [{ timePerQuestionSec: 4 }, 400, "Time must be 5 to 120 seconds."],
    [{ timePerQuestionSec: 121 }, 400, "Time must be 5 to 120 seconds."],
    [{ timePerQuestionSec: "20" }, 400, "Time must be 5 to 120 seconds."],
    [{ timePerQuestionSec: null }, 400, "Time must be 5 to 120 seconds."],
    [{ questionCount: 2 }, 400, "Pick 1 to 1 questions."],
    [{ questionCount: 0, timePerQuestionSec: 60 }, 400, "Pick 1 to 1 questions."],
    [{ questionCount: 1.5 }, 400, "Questions must be a whole number."],
    [{ setIds: [] }, 400, "Tick at least one set."],
    [{ setIds: "all" }, 400, "Tick at least one set."],
    [{ setIds: ["nope"] }, 404, "Set not found."],
    [{ topicId: crypto.randomUUID() }, 404, "Topic not found."],
  ];
  for (const [body, status, error] of refused) expect(await host("PATCH", url, body), JSON.stringify(body)).toMatchObject({ status, body: { error } });
  const after = await state();
  expect(after.settings).toEqual(before);
  expect(after.time_per_question_sec).toBe(20);
  expect((await host("PATCH", "/api/games/222222", { timePerQuestionSec: 30 })).status).toBe(404);
});

test("players rename themselves and leave; only the host removes others", async () => {
  const { host, url, join, ben, benId, state } = await lobby();
  const outsider = await apiFor(await hostSession());
  const hostId = (await state()).you.id;
  const me = `${url}/players/me`;

  expect((await ben("PATCH", me, { nickname: " Benny ", avatar: "2-2-2" })).status).toBe(204);
  expect((await state()).players[1]).toMatchObject({ nickname: "Benny", avatar: "2-2-2" });
  expect(await host("PATCH", me, { nickname: "BENNY" })).toMatchObject({ status: 409, body: { error: "That name's taken." } });
  expect((await ben("PATCH", me, { nickname: "" })).status).toBe(400);
  expect((await ben("PATCH", me, { avatar: "9-9-9" })).status).toBe(400);

  const notHost = { status: 403, body: { error: "Only the host can do that." } };
  expect(await ben("PATCH", url, { timePerQuestionSec: 30 })).toMatchObject(notHost);
  expect(await outsider("PATCH", url, { timePerQuestionSec: 30 })).toMatchObject(notHost);
  expect(await outsider("PATCH", me, { nickname: "Eve" })).toMatchObject({ status: 403, body: { error: "Join this game first." } });
  expect((await outsider("DELETE", `${url}/players/${benId}`)).status).toBe(403);
  expect((await (await apiFor())("DELETE", `${url}/players/${benId}`)).status).toBe(401);
  await outsider("POST", join, { nickname: "Eve", avatar: "1-1-1" });
  expect(await outsider("DELETE", `${url}/players/${benId}`)).toMatchObject(notHost);
  expect(await host("DELETE", `${url}/players/${hostId}`)).toMatchObject({ status: 409, body: { error: "The host can't leave the game." } });

  expect((await ben("DELETE", `${url}/players/${benId}`)).status).toBe(204);
  const eveId = (await state(outsider)).you.id;
  expect((await host("DELETE", `${url}/players/${eveId}`)).status).toBe(204);
  expect((await state()).players).toHaveLength(1);
  expect((await outsider("GET", `${url}/state`)).status).toBe(403);
  expect((await host("DELETE", `${url}/players/${eveId}`)).status).toBe(404);
});

test("everything is refused once the game has started, and every change is announced", async () => {
  const { code, id, host, url, ben, benId } = await lobby();
  let announced = 0;
  const channel = admin.channel(`game:${code}`);
  await new Promise<void>((resolve, reject) => channel.on("broadcast", { event: "state" }, () => { announced++; })
    .subscribe((status) => { if (status === "SUBSCRIBED") resolve(); else reject(new Error(status)); }));
  const changes = [
    () => host("PATCH", url, { timePerQuestionSec: 30 }),
    () => ben("PATCH", `${url}/players/me`, { nickname: "Benny" }),
    () => host("DELETE", `${url}/players/${benId}`),
  ];
  await admin.from("games").update({ status: "starting" }).eq("id", id);
  for (const change of changes) expect(await change()).toMatchObject({ status: 409, body: { error: "The game has already started." } });
  await new Promise((r) => setTimeout(r, 500));
  expect(announced).toBe(0);
  await admin.from("games").update({ status: "lobby" }).eq("id", id);
  for (const change of changes) expect((await change()).status).toBe(204);
  await expect.poll(() => announced).toBe(3);
  await admin.removeChannel(channel);
});
