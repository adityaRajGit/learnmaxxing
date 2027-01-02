import { test, expect, type Page } from "@playwright/test";
import { admin, apiFor, guestSession, hostSession, unique, type Session } from "./helpers";

const generalTopics: string[] = [];
test.afterAll(async () => { await admin.from("topics").delete().in("id", generalTopics); });

async function openAs(page: Page, session: Session) {
  await page.context().addCookies(session.cookies);
  await page.goto("/dashboard");
}
// A set with the given number of published and draft questions.
async function makeSet(session: Session, topic: { id?: string; name?: string; general?: boolean }, name: string, published: number, drafts: number) {
  const api = await apiFor(session);
  let topicId = topic.id;
  if (!topicId) {
    topicId = (await api("POST", "/api/topics", { icon: "flask", ...topic })).body.topic.id as string;
    if (topic.general) generalTopics.push(topicId);
  }
  const { set } = (await api("POST", "/api/sets", { topicId, name, general: !!topic.general })).body;
  const rows = Array.from({ length: published + drafts }, (_, i) => ({
    set_id: set.id, position: i, text: `Q${i}`, options: ["a", "b", "c", "d"], correct_index: 0, status: i < published ? "published" : "draft",
  }));
  if (rows.length) expect((await admin.from("questions").insert(rows)).error).toBeNull();
  return topicId;
}
const card = (page: Page, name: string) => page.getByRole("region", { name });

test("shows general and own sets in a topic with matching counts", async ({ page }) => {
  const [ad, host, other] = await Promise.all([hostSession("admin@test.dev"), hostSession(), hostSession()]);
  const name = unique("Chemistry");
  const id = await makeSet(ad, { name, general: true }, "Official set", 3, 2);
  await makeSet(host, { id }, "My notes", 2, 1);
  await makeSet(other, { id }, "Not yours", 5, 0);
  await openAs(page, host);

  const topic = card(page, name);
  await expect(topic.getByText("2 sets · 5 published")).toBeVisible();
  const [general, own] = [topic.getByRole("listitem").nth(0), topic.getByRole("listitem").nth(1)];
  await expect(general).toHaveText(/^Official setGeneral3 published$/);
  await expect(own).toHaveText(/^My notesYours ?Typed · 2 published · 1 draft$/);
  await expect(general.getByRole("link")).toHaveCount(0);
  await expect(own.getByRole("link", { name: "My notes" })).toBeVisible();
  await expect(page.getByText("Not yours")).toHaveCount(0);

  await expect(topic.getByRole("button", { name: `Start game: ${name}` })).toBeEnabled();
});

test("a topic with only drafts can't be started", async ({ page }) => {
  const host = await hostSession();
  await makeSet(host, { name: "Poetry" }, "Haiku", 0, 2);
  await openAs(page, host);
  await expect(card(page, "Poetry").getByText("1 set · 0 published")).toBeVisible();
  await expect(card(page, "Poetry").getByRole("button", { name: "Start game: Poetry" })).toBeDisabled();
  await expect(card(page, "Poetry").getByText("Publish a question to play this topic.")).toBeVisible();
});

test("a new host sees how to start, and their first set replaces it", async ({ page }) => {
  await openAs(page, await hostSession());
  await expect(page.getByText("No sets of your own yet.")).toBeVisible();
  await page.getByRole("link", { name: "New set" }).click();
  await page.getByRole("button", { name: "New topic" }).click();
  await page.getByLabel("Topic name").fill("Optics");
  await page.getByRole("button", { name: "Add topic" }).click();
  await expect(page.getByLabel("Topic", { exact: true }).locator("option:checked")).toHaveText("Optics");
  await page.getByLabel("Set name").fill("Lenses");
  await page.getByRole("button", { name: "Create set" }).click();
  await expect(page.getByRole("heading", { name: "Lenses" })).toBeVisible();
  await page.getByRole("link", { name: "Dashboard" }).click();
  await expect(card(page, "Optics").getByText("Lenses")).toBeVisible();
  await expect(page.getByText("No sets of your own yet.")).toHaveCount(0);
});

test("each topic has a tab, and Back returns to the one that was open", async ({ page }) => {
  const host = await hostSession();
  await makeSet(host, { name: "Algebra" }, "Equations", 1, 0);
  await makeSet(host, { name: "Poetry" }, "Haiku", 1, 0);
  await openAs(page, host);
  await expect(card(page, "Algebra")).toBeVisible(); // the first topic with own sets
  await expect(card(page, "Poetry")).toHaveCount(0);
  await page.getByRole("tab", { name: "Poetry" }).click();
  await expect(card(page, "Poetry").getByText("Haiku")).toBeVisible();
  await expect(card(page, "Algebra")).toHaveCount(0);
  await page.getByRole("link", { name: "Haiku" }).click();
  await expect(page.getByRole("heading", { name: "Haiku" })).toBeVisible();
  await page.goBack();
  await expect(card(page, "Poetry")).toBeVisible();
});

test("a guest session is sent to login", async ({ page }) => {
  await openAs(page, await guestSession());
  await expect(page).toHaveURL(/\/login$/);
});

test("the longest names fit a 360 px phone", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  const host = await hostSession();
  await makeSet(host, { name: "W".repeat(60) }, "M".repeat(100), 1, 1);
  await makeSet(host, { name: "Drawing" }, "My formulas", 16, 0);
  await openAs(page, host);
  await expect(card(page, "Drawing")).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
  await page.getByRole("tab", { name: "W".repeat(60) }).click();
  await expect(page.getByText("M".repeat(100))).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
});
