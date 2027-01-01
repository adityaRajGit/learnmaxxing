import { test, expect, type Page } from "@playwright/test";
import { admin, gameWith, openGame } from "./helpers";

const tile = (page: Page, name: string) => page.getByRole("group", { name: "Answers" }).getByRole("button", { name });
const rows = (page: Page) => page.getByRole("list", { name: "Standings" }).getByRole("listitem");

test("tap or press a key to answer, and see who else has", async ({ browser }) => {
  const game = await gameWith("Ann", "Ben");
  const [ann, ben] = await Promise.all(game.players.map((p) => openGame(browser, p.session, game.code)));
  await expect(ben.getByText("Waiting for the host to start…")).toBeVisible();
  await game.set({ status: "starting", phase_deadline: new Date(Date.now() + 30_000).toISOString() });
  for (const page of [ann, ben]) {
    await expect(page.getByRole("heading", { name: "Get ready…" })).toBeVisible();
    await expect(page.getByRole("timer")).toBeVisible();
  }
  await game.question(0);
  for (const page of [ann, ben]) {
    await expect(page.getByRole("heading", { name: "Question 1 of 3" })).toBeVisible();
    await expect(page.getByText("Which gas is produced at the anode in experiment 1?")).toBeVisible();
    await expect(page.getByText("Answered 0/3")).toBeVisible();
  }
  for (const [letter, text] of [["A", "Hydrogen"], ["B", "Chlorine"], ["C", "Oxygen"], ["D", "Nitrogen"]]) await expect(tile(ann, `${letter} ${text}`)).toBeVisible();

  await tile(ann, "Oxygen").click();
  await expect(tile(ann, "Oxygen")).toHaveAttribute("aria-pressed", "true");
  await expect(tile(ann, "Oxygen")).toContainText("Locked in");
  await expect(ben.getByText("Ann has answered")).toBeAttached();
  await expect(ben.getByText("Answered 1/3")).toBeVisible();
  await expect(ben.getByText("Locked in")).toHaveCount(0);

  await ben.keyboard.press("1");
  await expect(tile(ben, "Hydrogen")).toContainText("Locked in");
  await ben.keyboard.press("3"); // too late to change
  await tile(ben, "Chlorine").click({ force: true }); // Playwright would wait for it to be enabled
  await expect(tile(ben, "Hydrogen")).toContainText("Locked in");
  await expect(ann.getByText("Answered 2/3")).toBeVisible();
  const { data } = await admin.from("answers").select("player_id, choice_index").eq("game_id", game.id).order("choice_index");
  expect(data).toEqual([{ player_id: game.players[1].id, choice_index: 0 }, { player_id: game.players[0].id, choice_index: 2 }]);

  await game.question(1);
  await expect(ann.getByRole("heading", { name: "Question 2 of 3" })).toBeVisible();
  await expect(ann.getByText("Locked in")).toHaveCount(0); // nothing carries over
});

test("a refresh brings back the time, score and locked answer", async ({ browser }) => {
  const game = await gameWith("Ann");
  await admin.from("game_players").update({ score: 1840 }).eq("id", game.players[0].id);
  await game.question(1, 40);
  const page = await openGame(browser, game.players[0].session, game.code);
  await tile(page, "Chlorine").click();
  await expect(tile(page, "Chlorine")).toContainText("Locked in");
  await page.reload();
  await expect(tile(page, "Chlorine")).toContainText("Locked in");
  await expect(rows(page).first()).toContainText("1,840");
  const left = Number(await page.getByRole("timer").textContent());
  expect(left).toBeLessThanOrEqual(40);
  expect(left).toBeGreaterThan(20);
});

test("an answer that didn't arrive can be sent again", async ({ browser }) => {
  const game = await gameWith("Ann");
  await game.question(0);
  const page = await openGame(browser, game.players[0].session, game.code);
  await page.route("**/answer", (route) => route.abort());
  await tile(page, "Oxygen").click();
  await expect(page.getByText("Could not reach the server.")).toBeVisible();
  await expect(tile(page, "Oxygen")).toHaveAttribute("aria-pressed", "false");
  await page.unroute("**/answer");
  await tile(page, "Oxygen").click();
  await expect(tile(page, "Oxygen")).toContainText("Locked in");
  await expect(page.getByText("Could not reach the server.")).toHaveCount(0);
  await expect(page.getByText("Answered 1/2")).toBeVisible();
});

test("fits a 360 x 640 phone, with the top 3, your own row and everyone on request", async ({ browser }) => {
  const game = await gameWith("Ann", "Ben", "Cat", "Dan", "W".repeat(20));
  for (const [i, score] of [4000, 3000, 2000, 1000, 500].entries()) await admin.from("game_players").update({ score }).eq("id", game.players[i].id);
  await game.question(0);
  const page = await openGame(browser, game.players[4].session, game.code, { viewport: { width: 360, height: 640 }, hasTouch: true });
  for (const name of ["Hydrogen", "Chlorine", "Oxygen", "Nitrogen"]) {
    await expect(tile(page, name)).toBeInViewport({ ratio: 1 });
    expect((await tile(page, name).boundingBox())!.height).toBeGreaterThanOrEqual(56);
  }
  await expect(rows(page)).toHaveText([/1\.Ann4,000/, /2\.Ben3,000/, /3\.Cat2,000/, /5\.W{20} \(you\)500/]);
  await page.getByRole("button", { name: "Show all 6" }).click();
  await expect(rows(page)).toHaveCount(6);
  await page.getByRole("button", { name: "Show fewer" }).click();
  await tile(page, "Oxygen").tap();
  await expect(tile(page, "Oxygen")).toContainText("Locked in");
  await admin.from("game_questions").update({ text: "W".repeat(500), options: ["W".repeat(100), "b", "c", "d"] }).eq("game_id", game.id).eq("index", 1);
  await game.question(1);
  await expect(page.getByText("W".repeat(500))).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
});
