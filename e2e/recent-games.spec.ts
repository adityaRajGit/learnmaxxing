import { test, expect, type Browser, type BrowserContextOptions, type Page } from "@playwright/test";
import { admin, gameWith, hostSession, type Session } from "./helpers";

async function openDashboard(browser: Browser, session: Session, options: BrowserContextOptions = {}): Promise<Page> {
  const context = await browser.newContext(options);
  await context.addCookies(session.cookies);
  const page = await context.newPage();
  await page.goto("/dashboard");
  return page;
}
const games = (page: Page) => page.getByRole("region", { name: "Recent games" }).getByRole("listitem");

test("lists the games you hosted or joined, and links to their results", async ({ browser }) => {
  const game = await gameWith("Ann", "Ben");
  const [ann, ben] = game.players;
  const ends = (row: object) => admin.from("games").update(row).eq("id", game.id);

  // Hosted: first in the lobby, then playing, then finished.
  const host = await openDashboard(browser, game.hostSession);
  await expect(games(host)).toHaveText([new RegExp(`^Optics${game.code} · \\d+ \\w+ \\d{4}In the lobby$`)]);
  await game.question(0);
  await host.reload();
  await expect(games(host)).toContainText("Playing now");
  await expect(games(host)).not.toContainText("Winner");

  await admin.from("game_players").update({ score: 900, correct_count: 1 }).eq("id", ann.id);
  await game.set({ status: "finished", last_activity_at: "2026-12-14T23:30:00Z" });
  // Joined: the date is the player's own, not the server's.
  const page = await openDashboard(browser, ben.session, { timezoneId: "Asia/Kolkata" });
  await expect(games(page)).toHaveText([new RegExp(`^Optics${game.code} · 15 Dec 2026Winner: Ann$`)]);
  await expect(games(page).locator("svg").nth(1)).toBeVisible();

  await ends({ topic_id: null });
  await admin.from("game_players").update({ score: 900 }).eq("id", ben.id);
  await page.reload();
  await expect(games(page)).toContainText(/Deleted topic.*Winners: (Ann, Ben|Ben, Ann)/);
  await games(page).getByRole("link").click();
  await expect(page).toHaveURL(`/play/${game.code}`);
  await expect(page.getByRole("heading", { name: "Game over" })).toBeVisible();

  await admin.from("game_players").update({ score: 0 }).eq("game_id", game.id);
  await host.reload();
  await expect(games(host)).toContainText("No winner");
});

test("nobody else's games, and no card without games", async ({ browser }) => {
  const game = await gameWith("Ann");
  const page = await openDashboard(browser, await hostSession());
  await expect(page.getByRole("heading", { name: "Topics" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Recent games" })).toHaveCount(0);
  await expect(page.getByText(game.code)).toHaveCount(0);
});

test("20 at most, and long names fit a 360 px phone", async ({ browser }) => {
  const game = await gameWith("W".repeat(20), "M".repeat(20));
  const { data: me } = await game.hostSession.db.auth.getUser();
  const letters = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
  const code = () => Array.from({ length: 6 }, () => letters[Math.floor(Math.random() * letters.length)]).join("");
  const { data: more } = await admin.from("games").insert(Array.from({ length: 22 }, () => ({ code: code(), host_id: me.user!.id, question_count: 1 }))).select("id");
  await admin.from("game_players").insert(more!.map(({ id }) => ({ game_id: id, user_id: me.user!.id, nickname: "Host", avatar: "1-1-1" })));
  await admin.from("game_players").update({ score: 900 }).in("id", game.players.map((p) => p.id));
  await admin.from("topics").update({ name: "W".repeat(60) }).eq("owner_id", me.user!.id);
  await game.set({ status: "finished", last_activity_at: new Date(Date.now() + 1000).toISOString() });
  const page = await openDashboard(browser, game.hostSession, { viewport: { width: 360, height: 640 } });
  await expect(games(page)).toHaveCount(20);
  await expect(games(page).first()).toContainText("W".repeat(60));
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
});
