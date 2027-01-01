import { test, expect, type Browser, type Page } from "@playwright/test";
import { admin, apiFor, hostSession, type Session } from "./helpers";

const EXPLANATION = "Because";

/** A game with Ben in it, on a set with `questions` questions. */
async function setup(questions: number) {
  const host = await hostSession();
  const api = await apiFor(host);
  const { topic } = (await api("POST", "/api/topics", { name: "Optics" })).body;
  const { set } = (await api("POST", "/api/sets", { topicId: topic.id, name: "Lenses" })).body;
  const { error } = await admin.from("questions").insert(Array.from({ length: questions }, (_, i) => (
    { set_id: set.id, position: i, text: `Q${i}`, options: ["a", "b", "c", "d"], correct_index: 0, explanation: EXPLANATION, status: "published" })));
  expect(error).toBeNull();
  const ben = await hostSession();
  const benApi = await apiFor(ben);
  async function newGame() {
    const { code } = (await api("POST", "/api/games", { topicId: topic.id })).body as { code: string };
    const url = `/api/games/${code}`;
    expect((await benApi("POST", `${url}/join`, { nickname: "Ben", avatar: "1-1-1" })).status).toBe(201);
    return {
      code, url,
      update: async (row: object) => expect((await admin.from("games").update(row).eq("code", code)).error).toBeNull(),
      state: async () => (await benApi("GET", `${url}/state`)).body,
      questions: async () => (await admin.from("game_questions").select("text, games!inner(code)").eq("games.code", code).order("index")).data!.map((q) => q.text as string),
    };
  }
  return { host, api, ben, benApi, setId: set.id as string, newGame };
}
const past = () => new Date(Date.now() - 1000).toISOString();

async function open(browser: Browser, session: Session, code: string): Promise<Page> {
  const context = await browser.newContext();
  await context.addCookies(session.cookies);
  const page = await context.newPage();
  await page.goto(`/play/${code}`);
  await expect(page.getByRole("list", { name: "Players" })).toBeVisible();
  return page;
}

test("a game runs by itself from Start to the end, also for a player without realtime", async ({ browser }) => {
  test.setTimeout(90_000); // the game alone takes 30 s
  const { host, ben, newGame, api } = await setup(2);
  const game = await newGame();
  await api("PATCH", game.url, { timePerQuestionSec: 5 });
  const hostPage = await open(browser, host, game.code);
  const context = await browser.newContext();
  await context.addCookies(ben.cookies);
  const benPage = await context.newPage();
  await benPage.routeWebSocket(/\/realtime\//, (ws) => ws.close());
  await benPage.goto(`/play/${game.code}`);
  await expect(benPage.getByText("Waiting for the host to start…")).toBeVisible();

  await hostPage.getByRole("button", { name: "Start game" }).click();
  // Starting 3 s, questions 5 s plus grace, reveals 8 s because there is an explanation.
  for (const [title, timeout] of [["Get ready…", 3000], ["Question 1 of 2", 6000], ["Answer 1 of 2", 9000], ["Question 2 of 2", 12_000], ["Answer 2 of 2", 9000], ["Game over", 12_000]] as const) {
    await Promise.all([hostPage, benPage].map((page) => expect(page.getByRole("heading", { name: title })).toBeVisible({ timeout })));
  }
  await expect(hostPage.getByRole("timer")).toHaveCount(0);
  await expect(hostPage.getByRole("button", { name: "End game" })).toHaveCount(0);
  const { data } = await admin.from("games").select("started_at, finished_at").eq("code", game.code).single();
  const seconds = (Date.parse(data!.finished_at) - Date.parse(data!.started_at)) / 1000;
  expect(seconds).toBeGreaterThan(3 + 2 * (5.5 + 8));
  expect(seconds).toBeLessThan(3 + 2 * (5.5 + 8) + 5); // about half a second lost per phase at most
});

test("advance does nothing early, and 10 calls at once change the phase once", async () => {
  const { api, benApi, newGame } = await setup(3);
  const game = await newGame();
  const advance = (status: string, index: number | null, who = benApi) => who("POST", `${game.url}/advance`, { status, index });
  expect(await benApi("POST", `${game.url}/start`, {})).toMatchObject({ status: 403, body: { error: "Only the host can do that." } });
  expect((await api("POST", `${game.url}/start`, {})).status).toBe(204);
  expect(await api("POST", `${game.url}/start`, {})).toMatchObject({ status: 409, body: { error: "The game has already started." } });

  expect(await advance("starting", null)).toEqual({ status: 200, body: { advanced: false } });
  expect((await game.state()).status).toBe("starting");
  let announced = 0;
  const channel = admin.channel(`game:${game.code}`);
  await new Promise<void>((resolve, reject) => channel.on("broadcast", { event: "state" }, () => { announced++; })
    .subscribe((status) => { if (status === "SUBSCRIBED") resolve(); else reject(new Error(status)); }));

  for (const [from, index, to, next] of [["starting", null, "question", 0], ["question", 0, "reveal", 0], ["reveal", 0, "question", 1]] as const) {
    await game.update({ phase_deadline: past() });
    const before = announced;
    const results = await Promise.all(Array.from({ length: 10 }, (_, i) => advance(from, index, i % 2 ? api : benApi)));
    expect(results.filter((r) => r.body.advanced)).toHaveLength(1);
    expect(await game.state()).toMatchObject({ status: to, current_index: next });
    await new Promise((r) => setTimeout(r, 400));
    expect(announced).toBe(before + 1);
  }
  await admin.removeChannel(channel);

  const outsider = await apiFor(await hostSession());
  expect((await advance("question", 1, outsider)).status).toBe(403);
  for (const body of [{}, { status: "lobby", index: null }, { status: "question", index: "1" }, { status: "question", index: null }]) {
    expect((await benApi("POST", `${game.url}/advance`, body)).status).toBe(400);
  }
});

test("games pick different questions and keep them when the set is deleted", async () => {
  const { api, setId, newGame } = await setup(60);
  const [one, two, three] = [await newGame(), await newGame(), await newGame()];
  for (const game of [one, two]) expect((await api("POST", `${game.url}/start`, {})).status).toBe(204);
  const [first, second] = [await one.questions(), await two.questions()];
  expect(new Set(first).size).toBe(10);
  expect(first).not.toEqual(second);

  expect((await api("DELETE", `/api/sets/${setId}`)).status).toBe(204);
  expect(await one.questions()).toEqual(first);
  await one.update({ status: "question", current_index: 0, phase_deadline: null });
  expect((await one.state()).question.text).toBe(first[0]);
  expect(await api("POST", `${three.url}/start`, {})).toMatchObject({ status: 409, body: { error: "No playable questions in the selected sets." } });
  expect((await three.state()).status).toBe("lobby");
});

test("the host ends the game for everyone after confirming", async ({ browser }) => {
  const { host, ben, benApi, newGame } = await setup(3);
  const game = await newGame();
  const [hostPage, benPage] = await Promise.all([open(browser, host, game.code), open(browser, ben, game.code)]);
  await hostPage.getByRole("button", { name: "Start game" }).click();
  await expect(benPage.getByRole("heading", { name: "Question 1 of 3" })).toBeVisible({ timeout: 8000 });
  await expect(benPage.getByRole("button", { name: "End game" })).toHaveCount(0);
  expect((await benApi("POST", `${game.url}/end`, {})).status).toBe(403);

  await hostPage.getByRole("button", { name: "End game" }).click();
  await hostPage.getByRole("button", { name: "Keep playing" }).click();
  await expect(hostPage.getByRole("heading", { name: "Question 1 of 3" })).toBeVisible();
  await hostPage.getByRole("button", { name: "End game" }).click();
  await hostPage.getByRole("button", { name: "Yes, end it" }).click();
  for (const page of [hostPage, benPage]) await expect(page.getByRole("heading", { name: "Game over" })).toBeVisible();
});

test("a started game nobody touched for an hour is finished; a lobby stays open", async () => {
  const { api, benApi, newGame } = await setup(3);
  const [started, joined, lobby] = [await newGame(), await newGame(), await newGame()];
  for (const game of [started, joined]) await api("POST", `${game.url}/start`, {});
  for (const game of [started, joined, lobby]) await game.update({ last_activity_at: new Date(Date.now() - 61 * 60_000).toISOString() });
  expect(await started.state()).toMatchObject({ status: "finished", phase_deadline: null });
  expect(await benApi("POST", `${joined.url}/advance`, { status: "starting", index: null })).toEqual({ status: 200, body: { advanced: false } });
  expect((await joined.state()).status).toBe("finished");
  const late = await apiFor(await hostSession());
  expect((await late("POST", `${joined.url}/join`, { nickname: "Late", avatar: "1-1-1" })).status).toBe(409);
  expect((await lobby.state()).status).toBe("lobby");
});
