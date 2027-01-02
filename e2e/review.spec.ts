import { test, expect, type Page } from "@playwright/test";
import { admin, apiFor, CORRECT, gameWith, guestSession, openGame } from "./helpers";

const question = (page: Page, n: number) => page.getByRole("list", { name: "Questions" }).locator("> li").filter({ hasText: `Question ${n}` });
const option = (page: Page, n: number, text: string) => question(page, n).getByRole("list", { name: "Options" }).getByRole("listitem").filter({ hasText: text });

/** A finished game of 4 questions. Ann: right, wrong, nothing, right. Ben joined at question 4 and had it right. The host never answered. */
async function finished() {
  const game = await gameWith("Ann", "Ben");
  const [ann, ben] = game.players;
  await admin.from("game_questions").insert({ game_id: game.id, index: 3, text: "Which one is last?", options: ["w", "x", "y", "z"], correct_index: CORRECT });
  await admin.from("answers").insert(([[ann, 0, 2], [ann, 1, 0], [ann, 3, 2], [ben, 3, 2]] as const).map(([p, index, choice]) => ({
    game_id: game.id, player_id: p.id, question_index: index, choice_index: choice, is_correct: choice === CORRECT, response_ms: 1000, points: choice === CORRECT ? 975 : 0,
  })));
  await admin.from("game_players").update({ score: 1950, correct_count: 2, total_response_ms: 2000 }).eq("id", ann.id);
  await admin.from("game_players").update({ score: 975, correct_count: 1, total_response_ms: 1000, joined_at_index: 3 }).eq("id", ben.id);
  const longAgo = new Date(Date.now() - 5 * 86_400_000).toISOString();
  await game.set({ status: "finished", current_index: 3, question_count: 4, finished_at: longAgo, last_activity_at: longAgo });
  return { ...game, ann, ben, path: `/api/games/${game.code}/review` };
}

test("days later, a player reviews every question and filters their mistakes", async ({ browser }) => {
  const game = await finished();
  const page = await openGame(browser, game.ann.session, game.code);
  await expect(page.getByRole("tab", { name: "Ranking" })).toHaveAttribute("aria-selected", "true");
  await expect(page.getByRole("table", { name: "Final ranking" })).toBeVisible();
  await page.getByRole("tab", { name: "Review" }).click();
  await expect(page.getByRole("table", { name: "Final ranking" })).toBeHidden();
  await expect(page.getByText("You: 2/4")).toBeVisible();

  await expect(question(page, 1)).toContainText("Right");
  await expect(question(page, 1)).toContainText("Which gas is produced at the anode in experiment 1?");
  await expect(question(page, 1)).toContainText("Oxidation occurs at the anode, releasing oxygen.");
  await expect(question(page, 1)).toContainText("1 of 2 right");
  await expect(question(page, 1).getByRole("img", { name: "Ann" })).toBeVisible();
  await expect(option(page, 1, "Oxygen")).toContainText(/Correct answer.*Your answer/);
  await expect(question(page, 2)).toContainText("Wrong");
  await expect(option(page, 2, "Hydrogen")).toContainText("Your answer");
  await expect(option(page, 2, "Oxygen")).toContainText("Correct answer");
  await expect(question(page, 2)).toContainText("0 of 2 right");
  await expect(question(page, 3)).toContainText("No answer");
  await expect(question(page, 4)).toContainText("2 of 3 right");

  await page.getByLabel("Only my mistakes").check();
  await expect(page.getByRole("heading", { level: 3 })).toHaveText([/experiment 2/, /experiment 3/]);
  await page.getByLabel("Only my mistakes").uncheck();
  await expect(page.getByRole("heading", { level: 3 })).toHaveCount(4);
});

test("a player who joined at question 4 sees 'joined later' for the first three", async ({ browser }) => {
  const game = await finished();
  const page = await openGame(browser, game.ben.session, game.code);
  await page.getByRole("tab", { name: "Ranking" }).focus();
  await page.keyboard.press("ArrowRight");
  await expect(page.getByRole("tab", { name: "Review" })).toBeFocused();
  await expect(page.getByText("You: 1/1")).toBeVisible();
  for (const n of [1, 2, 3]) await expect(question(page, n)).toContainText("Joined later");
  await expect(question(page, 4)).toContainText("Right");
  await page.getByLabel("Only my mistakes").check();
  await expect(page.getByText("No mistakes. Well done!")).toBeVisible();
});

test("only players can read a review, and only once the game is over", async ({ browser }) => {
  const game = await finished();
  expect((await game.ann.api("GET", game.path)).body.questions).toHaveLength(4);
  const guest = await guestSession();
  const refused = await (await apiFor(guest))("GET", game.path);
  expect(refused).toEqual({ status: 403, body: { error: "Join this game first." } });
  expect((await (await apiFor())("GET", game.path)).status).toBe(401);
  expect((await game.ann.api("GET", "/api/games/222222/review")).status).toBe(404);
  const page = await openGame(browser, guest, game.code);
  await expect(page.getByText("This game is finishing. Wait for the next round.")).toBeVisible();
  await expect(page.getByRole("tab")).toHaveCount(0);

  for (const status of ["question", "reveal"]) {
    await game.set({ status, phase_deadline: new Date(Date.now() + 60_000).toISOString() });
    const early = await game.ann.api("GET", game.path);
    expect(early).toEqual({ status: 409, body: { error: "This game isn't over yet." } });
  }
});

test("a failed load can be tried again, and long texts fit a 360 px phone", async ({ browser }) => {
  const game = await finished();
  await admin.from("game_questions").update({ text: "W".repeat(500), options: ["W".repeat(200), "b", "c", "d"], explanation: "W".repeat(1000) }).eq("game_id", game.id).eq("index", 2);
  const page = await openGame(browser, game.ann.session, game.code, { viewport: { width: 360, height: 640 }, reducedMotion: "reduce" });
  await page.route("**/review", (route) => route.abort());
  await page.getByRole("tab", { name: "Review" }).click();
  await expect(page.getByText("Could not reach the server.")).toBeVisible();
  await page.unroute("**/review");
  await page.getByRole("button", { name: "Try again" }).click();
  await expect(question(page, 3)).toContainText("W".repeat(500));
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
});
