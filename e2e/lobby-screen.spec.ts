import { test, expect, type Browser, type Page } from "@playwright/test";
import { apiFor, hostSession, playerRow, type Session } from "./helpers";

const question = { text: "Q?", options: ["a", "b", "c", "d"], correctIndex: 0 };

async function open(browser: Browser, session: Session, code: string, viewport = { width: 1000, height: 900 }): Promise<Page> {
  const context = await browser.newContext({ viewport, permissions: ["clipboard-read", "clipboard-write"] });
  await context.addCookies(session.cookies);
  const page = await context.newPage();
  await page.goto(`/play/${code}`);
  await expect(page.getByRole("list", { name: "Players" })).toBeVisible();
  return page;
}

/** Optics has Lenses (3 questions and 2 drafts) and Mirrors (2). Waves has Sound (1). Ben has joined. */
async function setup(browser: Browser) {
  const host = await hostSession();
  const api = await apiFor(host);
  async function topic(name: string, sets: Record<string, number>) {
    const { topic } = (await api("POST", "/api/topics", { name })).body;
    const ids: string[] = [];
    for (const [setName, n] of Object.entries(sets)) {
      const { set } = (await api("POST", "/api/sets", { topicId: topic.id, name: setName })).body;
      for (let i = 0; i < n; i++) await api("POST", `/api/sets/${set.id}/questions`, question);
      ids.push(set.id);
    }
    return { id: topic.id as string, sets: ids };
  }
  const optics = await topic("Optics", { Lenses: 5, Mirrors: 2 });
  await topic("Waves", { Sound: 1 });
  const { questions } = (await api("GET", `/api/sets/${optics.sets[0]}/questions`)).body;
  await api("POST", `/api/sets/${optics.sets[0]}/questions/status`, { ids: questions.slice(0, 2).map((q: { id: string }) => q.id), status: "draft" });
  const { code } = (await api("POST", "/api/games", { topicId: optics.id })).body as { code: string };
  const ben = await hostSession();
  await (await apiFor(ben))("POST", `/api/games/${code}/join`, { nickname: "Ben", avatar: "3-0-5" });
  const [hostPage, benPage] = await Promise.all([open(browser, host, code), open(browser, ben, code)]);
  return { code, api, optics, hostPage, benPage };
}

test("the host's settings show up live for players, who can only read them", async ({ browser }) => {
  const { code, hostPage, benPage } = await setup(browser);
  const benSettings = benPage.getByRole("region", { name: "Settings" });
  await expect(benSettings).toContainText("Optics · 5 questions · 20 s each");
  await expect(benSettings).toContainText("Lenses, Mirrors");
  await expect(benPage.getByText("Waiting for the host to start…")).toBeVisible();
  for (const role of ["combobox", "checkbox", "spinbutton"] as const) await expect(benPage.getByRole(role)).toHaveCount(0);
  await expect(benPage.getByRole("button", { name: /Start|Remove/ })).toHaveCount(0);

  await expect(hostPage.getByText("2 drafts won't be included.")).toBeVisible();
  await hostPage.getByRole("checkbox", { name: "Lenses (3)" }).uncheck();
  await expect(benSettings).toContainText("Optics · 2 questions · 20 s each");
  await expect(hostPage.getByText(/drafts? won't/)).toHaveCount(0);
  await hostPage.getByRole("checkbox", { name: "Mirrors (2)" }).click();
  await expect(hostPage.getByText("Tick at least one set.")).toBeVisible();
  await expect(hostPage.getByRole("checkbox", { name: "Mirrors (2)" })).toBeChecked();

  await hostPage.getByRole("checkbox", { name: "Lenses (3)" }).check();
  await expect(hostPage.getByText("of 5")).toBeVisible();
  await hostPage.getByLabel("Questions").fill("4");
  await hostPage.getByLabel("Questions").press("Enter");
  await hostPage.getByLabel("Seconds each").fill("999");
  await hostPage.getByLabel("Seconds each").press("Tab");
  await expect(hostPage.getByLabel("Seconds each")).toHaveValue("120");
  await expect(benSettings).toContainText("Optics · 4 questions · 120 s each");

  await hostPage.getByLabel("Topic").selectOption("Waves");
  await expect(benSettings).toContainText("Waves · 1 question · 120 s each");
  await expect(hostPage.getByRole("checkbox", { name: "Sound (1)" })).toBeChecked();
  await hostPage.reload();
  await expect(hostPage.getByLabel("Seconds each")).toHaveValue("120");

  await hostPage.getByRole("button", { name: "Copy link" }).click();
  await expect(hostPage.getByText("Link copied.")).toBeVisible();
  expect(await hostPage.evaluate(() => navigator.clipboard.readText())).toBe(`http://localhost:3000/play/${code}`);
});

test("quick taps on several sets all count", async ({ browser }) => {
  const { hostPage, benPage } = await setup(browser);
  const [lenses, mirrors] = [hostPage.getByRole("checkbox", { name: "Lenses (3)" }), hostPage.getByRole("checkbox", { name: "Mirrors (2)" })];
  await hostPage.route("**/api/games/*", async (route) => { await new Promise((r) => setTimeout(r, 300)); await route.continue(); });
  await lenses.click();
  await lenses.click();
  await mirrors.click();
  await expect(lenses).toBeChecked();
  await expect(mirrors).not.toBeChecked();
  await expect(benPage.getByRole("region", { name: "Settings" })).toContainText("Optics · 2 questions");
  await expect(benPage.getByText("Lenses", { exact: true })).toBeVisible();
  await expect(lenses).toBeChecked();
  await expect(mirrors).not.toBeChecked();
});

test("Start is disabled when there is nothing to play, and a refused change is undone", async ({ browser }) => {
  const { api, optics, hostPage } = await setup(browser);
  const start = hostPage.getByRole("button", { name: "Start game" });
  await expect(start).toBeEnabled();
  // Deleted from another tab, so this page doesn't know yet. Until realtime is connected it also asks every 2 s, which would tell it.
  await hostPage.route("**/state", (route) => route.abort());
  await api("DELETE", `/api/sets/${optics.sets[1]}`);
  await hostPage.getByRole("checkbox", { name: "Lenses (3)" }).click();
  await expect(hostPage.getByText("Set not found.")).toBeVisible();
  await hostPage.unroute("**/state");
  await expect(hostPage.getByRole("checkbox", { name: "Lenses (3)" })).toBeChecked();
  await expect(hostPage.getByRole("checkbox", { name: "Mirrors (2)" })).toHaveCount(0);

  await api("DELETE", `/api/sets/${optics.sets[0]}`);
  await hostPage.reload();
  await expect(start).toBeDisabled();
  await expect(hostPage.getByText("No questions to play. Tick a set with published questions.")).toBeVisible();
  await hostPage.getByLabel("Topic").selectOption("Waves");
  await expect(start).toBeEnabled();
});

test("a new character and name show on every screen within about a second", async ({ browser }) => {
  const { hostPage, benPage } = await setup(browser);
  await benPage.getByRole("button", { name: "Edit" }).click();
  await benPage.getByRole("radio", { name: "Hat: crown" }).click();
  await benPage.getByLabel("Nickname").fill("Benny");
  const before = await playerRow(hostPage, "Ben").locator("svg").first().innerHTML();
  await benPage.getByRole("button", { name: "Save" }).click();
  await expect(playerRow(benPage, "Benny (you)")).toBeVisible();
  await expect(playerRow(hostPage, "Benny")).toBeVisible({ timeout: 1000 });
  expect(await playerRow(hostPage, "Benny").locator("svg").first().innerHTML()).not.toBe(before);
  await expect(benPage.getByLabel("Nickname")).toHaveCount(0);

  await hostPage.getByRole("button", { name: "Edit" }).click();
  await hostPage.getByLabel("Nickname").fill("benny");
  await hostPage.getByRole("button", { name: "Save" }).click();
  await expect(hostPage.getByText("That name's taken.")).toBeVisible();
  await hostPage.getByRole("button", { name: "Cancel" }).click();
  await expect(hostPage.getByLabel("Nickname")).toHaveCount(0);
});

test("the host removes a player, who can join again and then leave", async ({ browser }) => {
  const { hostPage, benPage } = await setup(browser);
  await expect(hostPage.getByRole("button", { name: "Leave game" })).toHaveCount(0);
  await hostPage.getByRole("button", { name: "Remove Ben" }).click();
  await expect(playerRow(hostPage, "Ben")).toHaveCount(0);
  await expect(benPage.getByText("You're no longer in this game.")).toBeVisible();
  await benPage.getByRole("button", { name: "Join again" }).click();
  await benPage.getByLabel("Nickname").fill("Ben");
  await benPage.getByRole("button", { name: "Join game" }).click();
  await expect(playerRow(hostPage, "Ben")).toContainText("online");
  await benPage.getByRole("button", { name: "Leave game" }).click();
  await expect(benPage).toHaveURL("http://localhost:3000/");
  await expect(playerRow(hostPage, "Ben")).toHaveCount(0);
});

test("the lobby fits a 360 px phone with the longest names", async ({ browser }) => {
  const { api, optics, hostPage, benPage } = await setup(browser);
  await api("PATCH", `/api/topics/${optics.id}`, { name: "W".repeat(60) });
  await api("PATCH", `/api/sets/${optics.sets[0]}`, { name: "W".repeat(100) });
  await benPage.getByRole("button", { name: "Edit" }).click();
  await benPage.getByLabel("Nickname").fill("W".repeat(20));
  await benPage.getByRole("button", { name: "Save" }).click();
  await expect(playerRow(hostPage, "W".repeat(20))).toBeVisible();
  for (const page of [hostPage, benPage]) {
    await page.setViewportSize({ width: 360, height: 740 });
    await page.reload();
    await expect(playerRow(page, "W".repeat(20))).toContainText("online");
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
  }
});
