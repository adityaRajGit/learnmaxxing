import AxeBuilder from "@axe-core/playwright";
import { test, expect, type Browser, type Page } from "@playwright/test";
import { admin, apiFor, CORRECT, gameWith, guestSession, hostSession, newEmail, openGame, type Session } from "./helpers";

/** What a keyboard user can reach: every control, but only one of each radio group. Arrow keys do the rest. */
async function checkKeyboard(page: Page) {
  const count = await page.evaluate(() => {
    const controls = [...document.querySelectorAll<HTMLElement>("a[href], button, input, select, textarea, summary, [tabindex='0']")]
      .filter((el) => el.tabIndex >= 0 && !el.matches(":disabled") && el.checkVisibility());
    const key = (el: HTMLElement) => (el instanceof HTMLInputElement && el.type === "radio" ? `radio ${el.name}` : el);
    Object.assign(window, { left: new Set(controls.map(key)), key });
    return controls.length;
  });
  const hidden = new Set<string>();
  // Twice around, because a page can start with the focus in the middle.
  for (let i = 0; i < count * 2 + 4; i++) {
    await page.keyboard.press("Tab");
    const step = await page.evaluate(() => {
      const { left, key } = window as unknown as { left: Set<unknown>; key: (el: Element) => unknown };
      const el = document.activeElement!;
      if (el === document.body) return { done: left.size === 0, invisible: null };
      left.delete(key(el));
      // The outline can be on a label or tile around the control.
      const outlined = [el, el.parentElement!, el.parentElement!.parentElement!].some((e) => { const s = getComputedStyle(e); return s.outlineStyle !== "none" && parseFloat(s.outlineWidth) > 0; });
      return { done: left.size === 0, invisible: outlined ? null : el.outerHTML.slice(0, 120) };
    });
    if (step.invisible) hidden.add(step.invisible);
    if (step.done) break;
  }
  const missed = await page.evaluate(() => [...(window as unknown as { left: Set<Element | string> }).left].map((el) => (typeof el === "string" ? el : el.outerHTML.slice(0, 120))));
  expect.soft(missed, `not reachable with Tab on ${page.url()}`).toEqual([]);
  expect.soft([...hidden], `focus can't be seen on ${page.url()}`).toEqual([]);
}

async function check(page: Page) {
  const { violations } = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).analyze();
  const found = violations.flatMap((v) => v.nodes.map((n) => `${v.id}: ${n.target.join(" ")} ${n.any[0]?.message ?? ""}`));
  expect.soft(found, `accessibility problems on ${page.url()}`).toEqual([]);
  expect.soft(await page.evaluate(() => document.getAnimations().length), `animations on ${page.url()}`).toBe(0);
  await checkKeyboard(page);
}

async function open(browser: Browser, session?: Session): Promise<Page> {
  const context = await browser.newContext({ reducedMotion: "reduce", viewport: { width: 390, height: 844 } });
  if (session) await context.addCookies(session.cookies);
  return context.newPage();
}

test("pages for everyone", async ({ browser }) => {
  const page = await open(browser);
  for (const path of ["/", "/privacy", "/login", "/play/ZZZZZZ"]) {
    await page.goto(path);
    await check(page);
  }
  await page.goto("/login");
  await page.getByLabel("Email").fill(newEmail());
  await page.getByRole("button", { name: "Send sign-in email" }).click();
  await expect(page.getByLabel("6-digit code")).toBeVisible();
  await check(page);
});

test("host pages", async ({ browser }) => {
  const session = await hostSession();
  const api = await apiFor(session);
  const page = await open(browser, session);
  await page.goto("/dashboard");
  await check(page); // without any sets
  const { topic } = (await api("POST", "/api/topics", { name: "Chemistry" })).body;
  const { set } = (await api("POST", "/api/sets", { topicId: topic.id, name: "Unit 3" })).body;
  const question = { set_id: set.id, text: "Which gas is produced at the anode?", options: ["Hydrogen", "Chlorine", "Oxygen", "Nitrogen"], correct_index: 2, explanation: "Oxidation.", source_quote: "Oxygen is produced at the anode." };
  const { error } = await admin.from("questions").insert([{ ...question, position: 0, status: "published" }, { ...question, position: 1, status: "draft" }]);
  expect(error).toBeNull();
  const { data: { user } } = await session.db.auth.getUser();
  await admin.from("documents").insert({ owner_id: user!.id, set_id: set.id, filename: "notes.pdf", status: "failed", error: "AI service busy. Try again.", settings: { count: 10 } });
  for (const path of ["/dashboard", "/profile", "/sets/new", "/sets/import", "/sets/import/document", `/sets/${set.id}`, `/sets/${set.id}?show=drafts`]) {
    await page.goto(path);
    await check(page);
  }
  await page.getByRole("button", { name: "Add a question" }).click();
  await page.getByRole("button", { name: /^(Save|Add) ?(question)?$/ }).click(); // with every error showing
  await check(page);
});

test("every screen of a game", async ({ browser }) => {
  const game = await gameWith("Ann", "Ben");
  const [ann] = game.players;
  const guest = await open(browser, await guestSession());
  await guest.goto(`/play/${game.code}`);
  await expect(guest.getByRole("button", { name: "Join game" })).toBeVisible();
  await check(guest);

  const options = { reducedMotion: "reduce", viewport: { width: 390, height: 844 } } as const;
  const [host, player] = await Promise.all([openGame(browser, game.hostSession, game.code, options), openGame(browser, ann.session, game.code, options)]);
  const both = async (heading: string | RegExp) => {
    for (const page of [host, player]) {
      await expect(page.getByRole("heading", { name: heading }).first()).toBeVisible();
      await check(page);
    }
  };
  await expect(player.getByRole("list", { name: "Players" })).toContainText("(host)");
  for (const page of [host, player]) await check(page); // the lobby

  await game.question(0, 300);
  await both("Question 1 of 3");
  expect((await ann.api("POST", `/api/games/${game.code}/answer`, { question_index: 0, choice_index: CORRECT })).status).toBeLessThan(300);
  await player.reload();
  await both("Question 1 of 3"); // one has answered
  await game.set({ status: "reveal", current_index: 0, phase_deadline: new Date(Date.now() + 300_000).toISOString() });
  await both("Answer 1 of 3");
  await game.set({ status: "finished", current_index: 2, phase_deadline: null, finished_at: new Date().toISOString() });
  await both("Game over");
  await player.getByRole("tab", { name: "Review" }).click();
  await expect(player.getByRole("list", { name: "Questions" })).toBeVisible();
  await check(player);
});
