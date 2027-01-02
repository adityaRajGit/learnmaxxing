import { test, expect, type Locator, type Page } from "@playwright/test";
import { admin, apiFor, gameWith, hostSession, openGame } from "./helpers";

const LAPTOP = { width: 1366, height: 650 };
const SIZES = [{ width: 360, height: 640 }, { width: 768, height: 1024 }, LAPTOP, { width: 1920, height: 1080 }];
const answers = (page: Page) => page.getByRole("group", { name: "Answers" }).getByRole("button");

async function addPlayers(gameId: string, count: number) {
  const rows = Array.from({ length: count }, (_, i) => ({ game_id: gameId, nickname: `Player ${i + 1}`, avatar: `${i % 8}-${(i * 3) % 8}-${(i * 5) % 8}`, score: 50 * i }));
  expect((await admin.from("game_players").insert(rows)).error).toBeNull();
}

/** A point 1 px inside each edge. */
async function edges(button: Locator): Promise<[string, number, number][]> {
  const { x, y, width, height } = (await button.boundingBox())!;
  return [["top", x + width / 2, y + 1], ["bottom", x + width / 2, y + height - 2], ["left", x + 1, y + height / 2], ["right", x + width - 2, y + height / 2]];
}

test("no page scrolls sideways at any size", async ({ page }) => {
  const host = await hostSession();
  const api = await apiFor(host);
  for (const name of ["Biology", "History", "Maths", "Physics", "Chemistry", "Geography"]) {
    const { topic } = (await api("POST", "/api/topics", { name })).body;
    await api("POST", "/api/sets", { topicId: topic.id, name: "Unit 1" });
  }
  const check = async (paths: string[]) => {
    for (const path of paths) {
      await page.goto(path);
      for (const size of SIZES) {
        await page.setViewportSize(size);
        expect.soft(await page.evaluate(() => document.documentElement.scrollWidth), `${path} at ${size.width} px`).toBeLessThanOrEqual(size.width);
      }
    }
  };
  await check(["/", "/login", "/auth/confirm", "/privacy", "/play/ZZZZZZ"]);
  await page.context().addCookies(host.cookies);
  await check(["/dashboard", "/profile", "/sets/new", "/sets/import", "/sets/import/document"]);
});

test("a press on the very edge of a button counts", async ({ page }) => {
  await page.goto("/");
  const join = page.getByRole("button", { name: "Join" });
  for (const [edge, x, y] of await edges(join)) {
    await page.reload(); // clears the message from the press before
    await page.getByLabel("Game code").fill("nope");
    await expect(page.getByText("That's not a valid game code.")).toHaveCount(0);
    await page.mouse.move(x, y);
    await page.waitForTimeout(150); // it lifts
    await page.mouse.down();
    await page.waitForTimeout(150); // and goes down
    await page.mouse.up();
    await expect(page.getByText("That's not a valid game code."), edge).toBeVisible();
    await page.mouse.move(0, 0);
  }
});

for (const device of ["mouse", "touch"] as const) {
  test(`a press on the very edge of an answer counts, by ${device}`, async ({ browser }) => {
    const game = await gameWith("Ann");
    await game.question(0, 300);
    const page = await openGame(browser, game.players[0].session, game.code, device === "touch" ? { viewport: { width: 360, height: 640 }, hasTouch: true, isMobile: true } : { viewport: LAPTOP });
    let sent: number[] = [];
    // Refused, so the answer unlocks and the next edge can be tried.
    await page.route("**/answer", (route) => { sent.push(route.request().postDataJSON().choice_index); return route.abort(); });
    await expect(answers(page)).toHaveCount(4);
    for (let i = 0; i < 4; i++) {
      for (const [edge, x, y] of await edges(answers(page).nth(i))) {
        sent = [];
        if (device === "touch") await page.touchscreen.tap(x, y);
        else {
          await page.mouse.move(x, y);
          await page.waitForTimeout(150);
          await page.mouse.down();
          await page.waitForTimeout(150);
          await page.mouse.up();
        }
        await expect.poll(() => sent, `answer ${i + 1}, ${edge}`).toEqual([i]);
        await expect(answers(page).nth(i)).toHaveAttribute("aria-disabled", "false");
        if (device === "mouse") await page.mouse.move(0, 0);
      }
    }
  });
}

test("with 50 players, the question, answers and standings fit a laptop without scrolling", async ({ browser }) => {
  const game = await gameWith("Ann");
  await addPlayers(game.id, 48);
  await game.question(0, 300);
  const page = await openGame(browser, game.players[0].session, game.code, { viewport: LAPTOP });
  await expect(page.getByText("Answered 0/50")).toBeVisible();
  for (let i = 0; i < 4; i++) await expect(answers(page).nth(i)).toBeInViewport({ ratio: 1 });
  const rows = page.getByRole("list", { name: "Standings" }).getByRole("listitem");
  await expect(rows).toHaveCount(8);
  for (let i = 0; i < 8; i++) await expect(rows.nth(i)).toBeInViewport({ ratio: 1 });
  await page.getByRole("button", { name: "Show all 50" }).click();
  await expect(rows).toHaveCount(50);
  await page.setViewportSize({ width: 360, height: 640 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
  await page.getByRole("button", { name: "Show fewer" }).click();
  await expect(rows).toHaveCount(4);
});

test("a lobby with 50 players shows everyone, with the code and Start in view", async ({ browser }) => {
  const game = await gameWith("Ann");
  await addPlayers(game.id, 48);
  const page = await openGame(browser, game.hostSession, game.code, { viewport: LAPTOP });
  await expect(page.getByRole("heading", { name: `Game code ${game.code}` })).toBeInViewport({ ratio: 1 });
  await expect(page.getByRole("button", { name: "Start game" })).toBeInViewport({ ratio: 1 });
  await expect(page.getByRole("list", { name: "Players" }).getByRole("listitem")).toHaveCount(50);
  await page.setViewportSize({ width: 360, height: 640 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
});

test("the timer turns red for the last 5 seconds", async ({ browser }) => {
  const game = await gameWith("Ann");
  await game.question(0, 12);
  const page = await openGame(browser, game.players[0].session, game.code, { reducedMotion: "reduce" });
  await expect(page.getByRole("timer")).toHaveCSS("background-color", "rgb(255, 214, 10)");
  await expect(page.getByRole("timer")).toHaveCSS("background-color", "rgb(255, 122, 92)", { timeout: 12_000 });
  expect(Number(await page.getByRole("timer").textContent())).toBeLessThanOrEqual(5);
});
