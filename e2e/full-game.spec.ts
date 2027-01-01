import { test, expect, type Browser, type Page } from "@playwright/test";
import { admin, apiFor, gameWith, hostSession, newEmail, newGame, openGame } from "./helpers";

const QUESTIONS = 3;
const tile = (page: Page, text: string) => page.getByRole("group", { name: "Answers" }).getByRole("button", { name: text });

/** Everything a page receives: API answers, page data and realtime messages. */
function record(page: Page) {
  const received: { from: string; text: string }[] = [];
  const pending: Promise<unknown>[] = [];
  page.on("response", (res) => {
    if (res.url().includes("/_next/")) return; // code, not data
    pending.push(res.text().then((text) => received.push({ from: new URL(res.url()).pathname, text })).catch(() => {})); // redirects have no body
  });
  page.on("websocket", (ws) => ws.on("framereceived", ({ payload }) => received.push({ from: "realtime", text: String(payload) })));
  return async () => { await Promise.all(pending); return received; };
}

/** Nothing may give an answer away, except a reveal's state and the review after the game. */
function expectNoLeaks(received: { from: string; text: string }[]) {
  const secrets = /correct_index|correctIndex|is_correct|explanation|SECRET|"points"/;
  const kinds = new Set<string>();
  for (const { from, text } of received) {
    kinds.add(from === "realtime" ? "realtime" : from.split("/").at(-1)!);
    if (!secrets.test(text)) continue;
    if (from.endsWith("/review")) continue;
    expect(from, text.slice(0, 300)).toMatch(/\/state$/);
    const state = JSON.parse(text);
    expect(state.status, text).toBe("reveal");
    // Only this question's explanation, never a later one's.
    expect(text.match(/SECRET \w+/g)).toEqual([`SECRET ${state.question.text.split(" ")[1]}`]);
  }
  for (const kind of ["state", "realtime"]) expect([...kinds]).toContain(kind); // the recording worked
}

async function joinAs(browser: Browser, code: string, nickname: string) {
  const page = await (await browser.newContext()).newPage();
  const received = record(page);
  await page.goto(`/play/${code}`);
  await page.getByLabel("Nickname").fill(nickname);
  await page.getByRole("button", { name: "Join game" }).click();
  return { page, received };
}

test("three browsers play from the lobby to the review, a fourth joins late, and no answer leaks", async ({ browser }) => {
  test.setTimeout(90_000);
  const email = newEmail();
  const session = await hostSession(email);
  const api = await apiFor(session);
  const { topic } = (await api("POST", "/api/topics", { name: "Optics" })).body;
  const { set } = (await api("POST", "/api/sets", { topicId: topic.id, name: "Lenses" })).body;
  for (const name of ["one", "two", "three"]) {
    await api("POST", `/api/sets/${set.id}/questions`, { text: `Question ${name} ?`, options: ["No", "Nope", `Yes ${name}`, "Never"], correctIndex: 2, explanation: `SECRET ${name}` });
  }

  // Lobby: the host comes from the dashboard, the others are guests with the link.
  const host = await (await browser.newContext()).newPage();
  await host.context().addCookies(session.cookies);
  const hostReceived = record(host);
  await host.goto("/dashboard");
  await host.getByRole("button", { name: "Start game: Optics" }).click();
  await expect(host).toHaveURL(/\/play\/[A-HJKMNP-Z2-9]{6}$/);
  const code = host.url().slice(-6);
  const [riya, sam] = await Promise.all([joinAs(browser, code, "Riya"), joinAs(browser, code, "Sam")]);
  const three = [host, riya.page, sam.page];
  for (const page of three) await expect(page.getByRole("list", { name: "Players" }).getByRole("listitem")).toHaveCount(3);
  await host.getByRole("button", { name: "Start game" }).click();

  /** Waits until all pages show this question, and returns its name. They must all show the same one. */
  async function sameQuestion(pages: Page[], n: number) {
    const names = await Promise.all(pages.map(async (page) => {
      await expect(page.getByRole("heading", { name: `Question ${n} of ${QUESTIONS}` })).toBeVisible({ timeout: 15_000 });
      return page.getByText(/^Question \w+ \?$/).textContent();
    }));
    expect(new Set(names).size).toBe(1);
  }
  const revealed = (pages: Page[], n: number) => Promise.all(pages.map((page) => expect(page.getByRole("heading", { name: `Answer ${n} of ${QUESTIONS}` })).toBeVisible()));

  // Question 1: the host and Riya are right, Sam is wrong. The last answer ends it early.
  await sameQuestion(three, 1);
  await tile(host, "Yes").click();
  await tile(riya.page, "Yes").click();
  await expect(host.getByText("Answered 2/3")).toBeVisible();
  await tile(sam.page, "Never").click();
  await revealed(three, 1);
  await expect(host.getByText(/^Correct! \+[\d,]+ points$/)).toBeVisible();
  await expect(sam.page.getByText("Wrong, no points", { exact: true })).toBeVisible();

  // Question 2: Zoe joins late and answers. Sam answers, then refreshes.
  await sameQuestion(three, 2);
  await tile(sam.page, "Yes").click();
  await sam.page.reload();
  await expect(tile(sam.page, "Yes")).toContainText("Locked in");
  const zoe = await joinAs(browser, code, "Zoe");
  const four = [...three, zoe.page];
  await sameQuestion(four, 2);
  await expect(host.getByText("Answered 1/4")).toBeVisible();
  for (const page of [zoe.page, host, riya.page]) await tile(page, "Yes").click();
  await revealed(four, 2);

  // Question 3: everyone answers. The last reveal is too late to join.
  await sameQuestion(four, 3);
  await tile(riya.page, "Nope").click();
  for (const page of [zoe.page, host, sam.page]) await tile(page, "Yes").click();
  await revealed(four, 3);
  const late = await (await browser.newContext()).newPage();
  await late.goto(`/play/${code}`);
  await expect(late.getByText("This game is finishing. Wait for the next round.")).toBeVisible();
  const lateApi = await apiFor(await hostSession());
  expect(await lateApi("POST", `/api/games/${code}/join`, { nickname: "Late", avatar: "1-1-1" })).toEqual({ status: 409, body: { error: "This game is finishing. Wait for the next round." } });

  // Results and review, for each player.
  const results = new Map([[host, ["3/3", 0]], [riya.page, ["2/3", 1]], [sam.page, ["2/3", 1]], [zoe.page, ["2/2", 0]]] as const);
  for (const page of four) {
    await expect(page.getByRole("heading", { name: "Game over" })).toBeVisible({ timeout: 15_000 });
    await expect(page.getByRole("list", { name: "Podium" }).getByRole("listitem").first()).toContainText(email.split("@")[0]);
    await expect(page.getByRole("table").getByRole("row")).toHaveCount(5);
    await page.getByRole("tab", { name: "Review" }).click();
    const [score, mistakes] = results.get(page)!;
    await expect(page.getByText(`You: ${score}`)).toBeVisible();
    await expect(page.getByRole("heading", { level: 3 })).toHaveCount(QUESTIONS);
    await page.getByLabel("Only my mistakes").check();
    await expect(page.getByRole("heading", { level: 3 })).toHaveCount(mistakes);
  }
  await zoe.page.getByLabel("Only my mistakes").uncheck();
  await expect(zoe.page.getByText("Joined later")).toHaveCount(1);
  await expect(zoe.page.getByText("2 of 3 right")).toHaveCount(1); // question 1, without Zoe

  for (const received of [hostReceived, riya.received, sam.received, zoe.received]) expectNoLeaks(await received());
});

test("the game goes on without the host, and waits while everyone is away", async ({ browser }) => {
  const game = await gameWith("Ann");
  const seconds = (n: number) => ({ time_per_question_sec: 5, phase_started_at: new Date().toISOString(), phase_deadline: new Date(Date.now() + n * 1000).toISOString() });
  const phase = async () => (await admin.from("games").select("status, current_index").eq("id", game.id).single()).data;
  await admin.from("game_questions").update({ explanation: null }).eq("game_id", game.id);
  await game.set({ status: "question", current_index: 0, ...seconds(6) });
  const host = await openGame(browser, game.hostSession, game.code);
  let ann = await openGame(browser, game.players[0].session, game.code);
  await tile(host, "Oxygen").click();
  await expect(tile(host, "Oxygen")).toContainText("Locked in");
  await expect(ann.getByText("Answered 1/2")).toBeVisible();

  await host.context().close();
  await expect(ann.getByRole("heading", { name: "Answer 1 of 3" })).toBeVisible({ timeout: 10_000 });
  await ann.context().close();
  const { data } = await admin.from("games").select("phase_deadline").eq("id", game.id).single();
  await new Promise((r) => setTimeout(r, Math.max(0, Date.parse(data!.phase_deadline) - Date.now()) + 2000));
  expect(await phase()).toEqual({ status: "reveal", current_index: 0 }); // nobody was there to move it on

  ann = await openGame(browser, game.players[0].session, game.code);
  await expect(ann.getByRole("heading", { name: "Question 2 of 3" })).toBeVisible({ timeout: 10_000 });
  const back = await openGame(browser, game.hostSession, game.code);
  await expect(back.getByRole("heading", { name: "Question 2 of 3" })).toBeVisible();
  await expect(back.getByRole("list", { name: "Standings" }).getByRole("listitem").first()).toContainText(/\(you\)(1,000|[5-9]\d\d)$/);
  await expect(back.getByRole("button", { name: "End game" })).toBeVisible();
});

test("a game with one question works, and is open to new players until its reveal", async ({ browser }) => {
  const game = await newGame();
  const host = await openGame(browser, game.hostSession, game.code);
  await host.getByRole("button", { name: "Start game" }).click();
  await expect(host.getByRole("heading", { name: "Question 1 of 1" })).toBeVisible({ timeout: 10_000 });
  const late = await apiFor(await hostSession());
  expect(await late("POST", game.join, { nickname: "Late", avatar: "1-1-1" })).toMatchObject({ status: 201, body: { player: { joined_at_index: 0, score: 0 } } });
  await expect(host.getByText("Answered 0/2")).toBeVisible();
  expect((await late("POST", `/api/games/${game.code}/answer`, { question_index: 0, choice_index: 1 })).status).toBe(200);
  await host.keyboard.press("1");
  await expect(host.getByRole("heading", { name: "Answer 1 of 1" })).toBeVisible();
  await expect(host.getByRole("heading", { name: "Game over" })).toBeVisible({ timeout: 10_000 });
  await host.getByRole("tab", { name: "Review" }).click();
  await expect(host.getByText("You: 1/1")).toBeVisible();
  await expect(host.getByText("1 of 2 right")).toBeVisible();
});
