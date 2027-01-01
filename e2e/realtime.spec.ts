import { test, expect, type Browser, type Page, type WebSocketRoute } from "@playwright/test";
import { admin, apiFor, hostSession, newGame } from "./helpers";

type Game = Awaited<ReturnType<typeof newGame>>;

const update = async (game: Game, row: object) => expect((await admin.from("games").update(row).eq("id", game.id)).error).toBeNull();
const signal = (game: Game, event: string, payload: object) => admin.channel(`game:${game.code}`).httpSend(event, payload);
const inSeconds = (s: number) => new Date(Date.now() + s * 1000).toISOString();
const row = (page: Page, name: string) => page.getByRole("list", { name: "Players" }).getByRole("listitem").filter({ hasText: name });

/** Opens the game as a new player. `prepare` runs before the page loads. */
async function play(browser: Browser, game: Game, nickname: string, prepare?: (page: Page) => Promise<unknown>): Promise<Page> {
  const session = await hostSession();
  const joined = await (await apiFor(session))("POST", game.join, { nickname, avatar: "3-0-5" });
  expect(joined.status).toBe(201);
  const context = await browser.newContext();
  await context.addCookies(session.cookies);
  const page = await context.newPage();
  await prepare?.(page);
  await page.goto(`/play/${game.code}`);
  await expect(row(page, nickname)).toBeVisible();
  return page;
}

test("three browsers count down together, even with a wrong device clock", async ({ browser }) => {
  const game = await newGame();
  const wrongClock = (page: Page) => page.addInitScript(() => { const real = Date.now; Date.now = () => real() + 90_000; });
  const pages = await Promise.all([play(browser, game, "Ana"), play(browser, game, "Ben"), play(browser, game, "Cleo", wrongClock)]);
  for (const page of pages) for (const name of ["Ana", "Ben", "Cleo"]) await expect(row(page, name)).toContainText("online");

  // When each browser first shows each number. performance.now() is not affected by the changed clock.
  const ticks = pages.map((page) => page.evaluate(() => new Promise<Record<string, number>>((resolve) => {
    const seen: Record<string, number> = {};
    const look = () => {
      const text = document.querySelector("[role=timer]")?.textContent;
      if (text) seen[text] ??= performance.timeOrigin + performance.now();
      if (text === "0") resolve(seen); else requestAnimationFrame(look);
    };
    look();
  })));
  const deadline = inSeconds(8);
  await update(game, { status: "starting", phase_deadline: deadline });
  await signal(game, "state", {});
  const seen = await Promise.all(ticks);
  for (const second of ["5", "4", "3", "2", "1", "0"]) {
    const times = seen.map((s) => s[second]);
    expect(Math.max(...times) - Math.min(...times), `second ${second}: ${times}`).toBeLessThan(500);
  }
  for (const s of seen) expect(Math.abs(s["0"] - Date.parse(deadline))).toBeLessThan(500);
});

test("joining and leaving show up live", async ({ browser }) => {
  const game = await newGame();
  const ana = await play(browser, game, "Ana");
  const ben = await play(browser, game, "Ben");
  await expect(row(ana, "Ben")).toContainText("online");
  await ben.context().close();
  await expect(row(ana, "Ben")).toContainText("offline");
});

test("the game keeps working with realtime blocked", async ({ browser }) => {
  const game = await newGame();
  const ana = await play(browser, game, "Ana", (page) => page.routeWebSocket(/\/realtime\//, (ws) => ws.close()));
  await play(browser, game, "Ben");
  await expect(row(ana, "Ben")).toBeVisible();
  await expect(row(ana, "Ben")).not.toContainText(/online|offline/);
  await update(game, { status: "starting", phase_deadline: inSeconds(30) });
  await expect(ana.getByRole("timer")).toBeVisible({ timeout: 4000 });
});

test("a dropped connection comes back", async ({ browser }) => {
  const game = await newGame();
  const sockets: WebSocketRoute[] = [];
  const ana = await play(browser, game, "Ana", (page) => page.routeWebSocket(/\/realtime\//, (ws) => { ws.connectToServer(); sockets.push(ws); }));
  await expect(row(ana, "Ana")).toContainText("online");
  const before = sockets.length;
  await sockets[before - 1].close();
  await expect.poll(() => sockets.length, { timeout: 15_000 }).toBeGreaterThan(before);
  await expect(row(ana, "Ana")).toContainText("online", { timeout: 15_000 });
});

test("a player's fake messages change nothing", async ({ browser }) => {
  const game = await newGame();
  const ana = await play(browser, game, "Ana");
  await expect(row(ana, "Ana")).toContainText("online");
  const { db } = await hostSession();
  const fake = { status: "starting", phase_deadline: inSeconds(60), players: [{ id: "x", nickname: "Fake" }] };
  const refetch = ana.waitForResponse((r) => r.url().endsWith("/state"));
  await db.channel(`game:${game.code}`).httpSend("state", fake);
  await refetch;
  await db.channel(`game:${game.code}`).httpSend("answered", { question_index: "x", player_id: {} });
  await db.channel(`game:${game.code}`).httpSend("next_game", { code: 7 });
  await ana.waitForTimeout(700);
  await expect(ana.getByRole("timer")).toHaveCount(0);
  await expect(ana.getByRole("list", { name: "Players" }).getByRole("listitem")).toHaveCount(2);
  await expect(ana.getByText("Fake")).toHaveCount(0);
});

test("a join announces itself once and carries no game data", async () => {
  const game = await newGame();
  const messages: { event: string; payload: unknown }[] = [];
  const channel = admin.channel(`game:${game.code}`);
  await new Promise<void>((resolve, reject) => channel
    .on("broadcast", { event: "*" }, ({ event, payload }) => messages.push({ event, payload }))
    .subscribe((status) => { if (status === "SUBSCRIBED") resolve(); else reject(new Error(status)); }));
  const api = await apiFor(await hostSession());
  await api("POST", game.join, { nickname: "Ana", avatar: "3-0-5" });
  await expect.poll(() => messages.length).toBe(1);
  await api("POST", game.join, { nickname: "Ana", avatar: "3-0-5" });
  await new Promise((r) => setTimeout(r, 500));
  expect(messages).toHaveLength(1);
  expect(messages[0].event).toBe("state");
  expect(Object.keys(messages[0].payload as object).filter((k) => k !== "id")).toEqual([]);
  await admin.removeChannel(channel);
});
