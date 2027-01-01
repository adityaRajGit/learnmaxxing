import { test, expect } from "@playwright/test";
import { admin, hostSession, newEmail, newGame } from "./helpers";

const players = async (gameId: string) =>
  (await admin.from("game_players").select("user_id, nickname, avatar").eq("game_id", gameId).order("joined_at")).data!;

test("a guest joins from the home page, comes back, and has everything filled in for the next game", async ({ page }) => {
  const [first, second] = await Promise.all([newGame(), newGame()]);
  await page.goto("/");
  await page.getByLabel("Game code").fill(first.code);
  await page.getByRole("button", { name: "Join" }).click();
  await expect(page.getByText("Sharing a device? Use a private window.")).toBeVisible();
  await page.getByLabel("Nickname").fill("Riya");
  await page.getByRole("button", { name: "Join game" }).click();
  await expect(page.getByText("You're in, Riya.")).toBeVisible();

  const [, riya] = await players(first.id);
  expect(riya.nickname).toBe("Riya");
  const { data: { user } } = await admin.auth.admin.getUserById(riya.user_id);
  expect(user!.is_anonymous).toBe(true);

  await page.reload();
  await expect(page.getByText("You're in, Riya.")).toBeVisible();
  await expect(page.getByLabel("Nickname")).toHaveCount(0);

  await page.goto(`/play/${second.code}`);
  await expect(page.getByLabel("Nickname")).toHaveValue("Riya");
  await page.getByRole("button", { name: "Join game" }).click();
  await expect(page.getByText("You're in, Riya.")).toBeVisible();
  expect((await players(second.id))[1]).toEqual(riya); // the same guest with the same character
});

test("a signed-in host keeps their account, and a taken name can be changed", async ({ page }) => {
  const game = await newGame();
  const email = newEmail();
  const host = await hostSession(email);
  await admin.from("game_players").insert({ game_id: game.id, nickname: "Sam", avatar: "1-1-1" });
  await page.context().addCookies(host.cookies);
  await page.goto(`/play/${game.code}`);
  await expect(page.getByLabel("Nickname")).toHaveValue(email.split("@")[0]);
  await page.getByRole("radio", { name: "Hat: crown" }).click();
  await page.getByLabel("Nickname").fill("sam");
  await page.getByRole("button", { name: "Join game" }).click();
  await expect(page.getByText("That name's taken.")).toBeVisible();
  await expect(page.getByRole("radio", { name: "Hat: crown" })).toBeChecked();
  await page.getByLabel("Nickname").fill("Sam 2");
  await page.getByRole("button", { name: "Join game" }).click();
  await expect(page.getByText("You're in, Sam 2.")).toBeVisible();
  const { data: { user } } = await host.db.auth.getUser();
  const me = (await players(game.id)).find((p) => p.nickname === "Sam 2")!;
  expect(me.user_id).toBe(user!.id);
  expect(me.avatar).toMatch(/-1$/);
});

test("guest sign-in that fails can be tried again", async ({ page }) => {
  const game = await newGame();
  await page.route("**/auth/v1/signup*", (route) => route.abort());
  await page.goto(`/play/${game.code}`);
  await page.getByLabel("Nickname").fill("Riya");
  await page.getByRole("button", { name: "Join game" }).click();
  await expect(page.getByText("Could not connect. Try again.")).toBeVisible();
  await page.unroute("**/auth/v1/signup*");
  await page.getByRole("button", { name: "Join game" }).click();
  await expect(page.getByText("You're in, Riya.")).toBeVisible();
});

test("a game on its last reveal is closed to new players", async ({ page }) => {
  const game = await newGame();
  await admin.from("games").update({ status: "reveal", current_index: 0 }).eq("id", game.id);
  await page.goto(`/play/${game.code}`);
  await expect(page.getByText("This game is finishing. Wait for the next round.")).toBeVisible();
  await expect(page.getByLabel("Nickname")).toHaveCount(0);
});

test("the join screen fits a 360 px phone", async ({ page }) => {
  const game = await newGame();
  await page.setViewportSize({ width: 360, height: 740 });
  await page.goto(`/play/${game.code}`);
  await page.getByLabel("Nickname").fill("W".repeat(20));
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
  await page.getByRole("button", { name: "Join game" }).click();
  await expect(page.getByText(/You're in, W+/)).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
});
