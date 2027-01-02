import { test, expect, type Page } from "@playwright/test";
import { admin, apiFor, gameWith, newGame, openGame, playerRow } from "./helpers";

const ranking = (page: Page) => page.getByRole("table", { name: "Final ranking" }).getByRole("row");
const podium = (page: Page) => page.getByRole("list", { name: "Podium" }).getByRole("listitem");

test("the podium and the full ranking", async ({ browser }) => {
  const game = await gameWith("Ann", "Ben", "Cat");
  for (const [i, row] of [
    { score: 1840, correct_count: 2, total_response_ms: 9000 }, { score: 2900, correct_count: 3, total_response_ms: 3600 }, { score: 0, joined_at_index: 2 },
  ].entries()) await admin.from("game_players").update(row).eq("id", game.players[i].id);
  await game.set({ status: "finished", current_index: 2, phase_deadline: null });
  const page = await openGame(browser, game.players[0].session, game.code);
  await expect(page.getByRole("heading", { name: "Game over" })).toBeVisible();
  await expect(podium(page)).toHaveText([/^1Ben2,900$/, /^2Ann1,840$/, /^3.+0$/]);
  await expect(ranking(page)).toHaveText([/Rank.*Player.*Score.*Correct.*Average time/, /^1Ben2,9003\/31\.2 s$/, /^2Ann \(you\)1,8402\/34\.5 s$/, /^3.*00\/3–$/, /^3Cat00\/1–$/]);
  const [first, second, third] = await Promise.all([0, 1, 2].map((i) => podium(page).nth(i).boundingBox()));
  expect(second!.x).toBeLessThan(first!.x);
  expect(first!.x).toBeLessThan(third!.x);
  await expect(page.getByRole("link", { name: "Back to dashboard" })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Play again" })).toHaveCount(0);
});

test("a 12-letter name stays in one piece on the podium", async ({ browser }) => {
  const names = ["Bartholomew", "Maximilianna", "Wilhelmina M"];
  const game = await gameWith(...names);
  for (const [i, p] of game.players.entries()) await admin.from("game_players").update({ score: 900 - i * 100 }).eq("id", p.id);
  await game.set({ status: "finished", current_index: 2, phase_deadline: null });
  const page = await openGame(browser, game.players[0].session, game.code);
  for (const size of [{ width: 360, height: 640 }, { width: 1366, height: 650 }]) {
    await page.setViewportSize(size);
    for (const name of names.slice(0, 2)) {
      const lines = await podium(page).getByText(name, { exact: true }).evaluate((el) => { const r = document.createRange(); r.selectNodeContents(el); return r.getClientRects().length; });
      expect(lines, `${name} at ${size.width} px`).toBe(1);
    }
  }
});

test("ending the game during a question keeps the answers already given", async ({ browser }) => {
  const game = await gameWith("Ann", "Ben");
  await game.question(1);
  await game.players[0].api("POST", `/api/games/${game.code}/answer`, { question_index: 1, choice_index: 2 });
  const ben = await openGame(browser, game.players[1].session, game.code);
  await expect(ben.getByRole("heading", { name: "Question 2 of 3" })).toBeVisible();
  expect((await game.host("POST", `/api/games/${game.code}/end`, {})).status).toBe(204);
  await expect(ranking(ben).nth(1)).toHaveText(/^1Ann(1,000|9\d\d)1\/2\d\.\d s$/);
  await expect(ranking(ben).filter({ hasText: "Ben (you)" })).toContainText("0/2");
});

test("a game that ended in the lobby has no ranking", async ({ browser }) => {
  const game = await gameWith("Ann");
  await game.set({ status: "finished" });
  const page = await openGame(browser, game.players[0].session, game.code);
  await expect(page.getByText("The game ended before the first question.")).toBeVisible();
  await expect(podium(page)).toHaveCount(0);
});

test("the host plays again and a guest follows with their name filled in", async ({ browser }) => {
  const game = await newGame();
  expect((await game.host("PATCH", `/api/games/${game.code}`, { timePerQuestionSec: 45 })).status).toBe(204);
  const guest = await (await browser.newContext()).newPage();
  await guest.goto(`/play/${game.code}`);
  await guest.getByLabel("Nickname").fill("Riya");
  await guest.getByRole("button", { name: "Join game" }).click();
  await expect(playerRow(guest, "Riya (you)")).toBeVisible();
  const host = await openGame(browser, game.hostSession, game.code);
  await host.getByRole("button", { name: "End game" }).click();
  await host.getByRole("button", { name: "Yes, end it" }).click();
  await expect(guest.getByText("If the host plays again, you can join from here.")).toBeVisible();

  await host.getByRole("button", { name: "Play again" }).click();
  await expect(playerRow(host, "(host, you)")).toBeVisible();
  const url = host.url();
  expect(url).toMatch(/\/play\/[A-HJKMNP-Z2-9]{6}$/);
  expect(url).not.toContain(game.code);
  const { body } = await game.host("GET", `/api/games/${url.slice(-6)}/state`);
  expect(body).toMatchObject({ status: "lobby", question_count: 1, time_per_question_sec: 45, settings: { topic: { name: "Optics" }, sets: [{ name: "Lenses" }] } });

  await guest.reload(); // the offer comes from the state, so it survives this
  await guest.getByRole("link", { name: "Join next game" }).click();
  await expect(guest).toHaveURL(url);
  await expect(guest.getByLabel("Nickname")).toHaveValue("Riya");
  await guest.getByRole("button", { name: "Join game" }).click();
  await expect(playerRow(host, "Riya")).toBeVisible();

  await host.goto(`/play/${game.code}`);
  await host.getByRole("link", { name: "Go to the next game" }).click();
  await expect(host).toHaveURL(url);
});

test("an open screen gets the offer live, and a fake message can't change it", async ({ browser }) => {
  const game = await gameWith("Ann");
  await game.set({ status: "finished", current_index: 2 });
  const page = await openGame(browser, game.players[0].session, game.code);
  await expect(page.getByRole("heading", { name: "Game over" })).toBeVisible();
  await game.players[0].session.db.channel(`game:${game.code}`).httpSend("next_game", { code: "AAAAAA" });
  await page.waitForTimeout(700);
  await expect(page.getByRole("link", { name: "Join next game" })).toHaveCount(0);
  const { body } = await game.host("POST", `/api/games/${game.code}/play-again`, {});
  await expect(page.getByRole("link", { name: "Join next game" })).toHaveAttribute("href", `/play/${body.code}`);
});

test("play again: host only, finished games only, and one next game however often it's pressed", async () => {
  const game = await gameWith("Ann");
  const path = `/api/games/${game.code}/play-again`;
  expect(await game.host("POST", path, {})).toEqual({ status: 409, body: { error: "This game isn't over yet." } });
  await game.set({ status: "finished", current_index: 2 });
  expect((await game.players[0].api("POST", path, {})).status).toBe(403);
  expect((await (await apiFor())("POST", path, {})).status).toBe(401);
  const all = await Promise.all(Array.from({ length: 5 }, () => game.host("POST", path, {})));
  expect(new Set(all.map((r) => r.status))).toEqual(new Set([201]));
  expect(new Set(all.map((r) => r.body.code)).size).toBe(1);
  await admin.from("questions").delete().in("set_id", (await admin.from("games").select("set_ids").eq("id", game.id).single()).data!.set_ids);
  await admin.from("games").update({ status: "finished" }).eq("code", all[0].body.code);
  expect(await game.host("POST", path, {})).toEqual({ status: 409, body: { error: "No playable questions in the selected sets." } });
});

test("podium and confetti move only if the player is fine with motion, and a 360 px phone fits it all", async ({ browser }) => {
  const game = await gameWith("W".repeat(20), "M".repeat(20));
  await admin.from("game_players").update({ score: 148_000, correct_count: 148, total_response_ms: 148 * 100_000 }).in("id", game.players.map((p) => p.id));
  await game.set({ status: "finished", current_index: 147, question_count: 148 });
  const names = (page: Page) => page.evaluate(() => [...new Set(document.getAnimations().map((a) => (a as CSSAnimation).animationName))].sort());
  const open = async (reducedMotion: "reduce" | "no-preference") => {
    const page = await openGame(browser, game.players[0].session, game.code, { reducedMotion, viewport: { width: 360, height: 640 } });
    await expect(page.getByRole("heading", { name: "Game over" })).toBeVisible();
    return page;
  };
  const moving = await open("no-preference");
  await moving.addStyleTag({ content: "* { animation-duration: 30s !important; }" }); // long enough to look at
  await expect.poll(() => names(moving)).toEqual(["confetti", "rise"]);
  const still = await open("reduce");
  expect(await names(still)).toEqual([]);
  await expect(podium(still).first()).toBeVisible();
  expect(await still.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
});
