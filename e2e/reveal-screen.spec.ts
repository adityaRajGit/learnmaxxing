import { test, expect, type Page } from "@playwright/test";
import { admin, gameWith, openGame } from "./helpers";

const tile = (page: Page, name: string) => page.getByRole("list", { name: "Answers" }).getByRole("listitem").filter({ hasText: name });
const rows = (page: Page) => page.getByRole("list", { name: "Standings" }).getByRole("listitem");

/** Answers question 1 (oxygen is right), then shows its reveal. Ann was first and is wrong; Ben was right; Cat didn't answer. */
async function revealed() {
  const game = await gameWith("Ann", "Ben", "Cat");
  const [ann, ben, cat] = game.players;
  await admin.from("game_players").update({ score: 900, total_response_ms: 2000 }).eq("id", ann.id);
  await admin.from("game_players").update({ score: 500, total_response_ms: 9000 }).eq("id", ben.id);
  await admin.from("game_players").update({ score: 100, total_response_ms: 9000 }).eq("id", cat.id);
  await game.question(0);
  await ann.api("POST", `/api/games/${game.code}/answer`, { question_index: 0, choice_index: 0 });
  await ben.api("POST", `/api/games/${game.code}/answer`, { question_index: 0, choice_index: 2 });
  const reveal = (index = 0) => game.set({ status: "reveal", current_index: index, phase_deadline: new Date(Date.now() + 60_000).toISOString() });
  return { ...game, ann, ben, cat, reveal };
}

test("everyone sees the answer, the picks, their own result and the new ranking", async ({ browser }) => {
  const game = await revealed();
  const [ann, ben, cat] = await Promise.all([game.ann, game.ben, game.cat].map((p) => openGame(browser, p.session, game.code)));
  for (const page of [ann, ben, cat]) {
    await expect(page.getByRole("heading", { name: "Question 1 of 3" })).toBeVisible();
    await expect(page.getByText("Oxidation occurs")).toHaveCount(0);
  }
  await game.reveal();
  for (const page of [ann, ben, cat]) {
    await expect(page.getByRole("heading", { name: "Answer 1 of 3" })).toBeVisible();
    await expect(tile(page, "Oxygen")).toContainText("Correct answer");
    await expect(page.getByText("Correct answer")).toHaveCount(1);
    await expect(tile(page, "Hydrogen")).toContainText("1 picked this");
    await expect(tile(page, "Chlorine")).toContainText("0 picked this");
    await expect(tile(page, "Oxygen")).toContainText("1 picked this");
    await expect(page.getByText("Oxidation occurs at the anode, releasing oxygen.")).toBeVisible();
  }
  await expect(ann.getByText("Wrong, no points", { exact: true })).toBeVisible();
  await expect(tile(ann, "Hydrogen")).toContainText("Your answer");
  await expect(ben.getByText(/^Correct! \+(1,000|9\d\d) points$/)).toBeVisible();
  await expect(tile(ben, "Oxygen")).toContainText("Your answer");
  await expect(cat.getByText("No answer, no points", { exact: true })).toBeVisible();
  await expect(cat.getByText("Your answer")).toHaveCount(0);
  await expect(ben.getByRole("status").filter({ hasText: "The answer is C, Oxygen." })).toHaveText(/^Correct!/);

  await expect(rows(ann)).toHaveText([/1\.Ben.*up 11,[45]\d\d/, /2\.You.*down 1900/, /3\.Cat.*no change100/, /4\..*no change0/]);
});

test("someone who joins during the reveal is told when they play", async ({ browser }) => {
  const game = await revealed();
  await game.reveal();
  await admin.from("game_players").update({ joined_at_index: 1 }).eq("id", game.cat.id);
  const page = await openGame(browser, game.cat.session, game.code);
  await expect(page.getByText("You play from the next question", { exact: true })).toBeVisible();
});

test("tiles and rows move, unless the player asked for less motion", async ({ browser }) => {
  const game = await revealed();
  await game.reveal();
  const names = (page: Page) => page.evaluate(() => document.getAnimations().map((a) => (a as CSSAnimation).animationName));
  // Animations end quickly, so they are slowed down from the start to look at them.
  const open = async (reducedMotion: "reduce" | "no-preference") => {
    const page = await openGame(browser, game.ann.session, game.code, { reducedMotion });
    await expect(page.getByRole("heading", { name: "Answer 1 of 3" })).toBeVisible();
    await page.addStyleTag({ content: "* { animation-duration: 30s !important; }" });
    return page;
  };
  const moving = await open("no-preference");
  await expect.poll(async () => new Set(await names(moving))).toEqual(new Set(["grow", "fade-tile", "stamp", "slide-rank"]));
  const still = await open("reduce");
  expect(await names(still)).toEqual([]);
  const [first, second] = [await rows(still).nth(0).boundingBox(), await rows(still).nth(1).boundingBox()];
  expect(first!.x).toBeLessThan(second!.x);
});

test("fits a 360 px phone with long texts and no explanation", async ({ browser }) => {
  const game = await revealed();
  await game.reveal();
  const page = await openGame(browser, game.ben.session, game.code, { viewport: { width: 360, height: 640 }, reducedMotion: "reduce" });
  for (const name of ["Hydrogen", "Chlorine", "Oxygen", "Nitrogen"]) await expect(tile(page, name)).toBeInViewport({ ratio: 1 });
  await admin.from("game_questions").update({ text: "W".repeat(500), options: ["W".repeat(200), "b", "c", "d"], explanation: null }).eq("game_id", game.id).eq("index", 1);
  await admin.from("game_players").update({ nickname: "W".repeat(20), score: 148_000 }).eq("id", game.ben.id);
  await game.reveal(1);
  await expect(page.getByText("W".repeat(500))).toBeVisible();
  await expect(page.getByRole("heading", { name: "Why" })).toHaveCount(0);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
});
