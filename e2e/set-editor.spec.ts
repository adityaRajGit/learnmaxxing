import { test, expect, type Page } from "@playwright/test";
import { admin, apiFor, guestSession, hostSession, unique, type Session } from "./helpers";

const generalTopics: string[] = [];
test.afterAll(async () => { await admin.from("topics").delete().in("id", generalTopics); });

async function openAs(page: Page, session: Session, path: string) {
  await page.context().addCookies(session.cookies);
  return page.goto(path);
}
/** A set holding questions named Q1, Q2… with the given statuses. Returns its id. */
async function makeSet(session: Session, statuses: ("draft" | "published")[] = [], general = false): Promise<string> {
  const api = await apiFor(session);
  const { topic } = (await api("POST", "/api/topics", { name: unique("Topic"), general })).body;
  if (general) generalTopics.push(topic.id);
  const { set } = (await api("POST", "/api/sets", { topicId: topic.id, name: "Unit 3", general })).body;
  const rows = statuses.map((status, i) => ({
    set_id: set.id, position: i, text: `Q${i + 1}`, options: ["a", "b", "c", "d"], correct_index: 1, status, source_quote: status === "draft" ? `Quote ${i + 1}` : null,
  }));
  if (rows.length) expect((await admin.from("questions").insert(rows)).error).toBeNull();
  return set.id;
}
async function saved(set: string) {
  const { data } = await admin.from("questions").select("text, status").eq("set_id", set).order("position");
  return data!.map((q) => `${q.text} ${q.status}`);
}
const headings = (page: Page) => page.getByRole("heading", { level: 3 });
async function fillQuestion(page: Page, text: string, options: string[], correct: string) {
  await page.getByLabel("Question", { exact: true }).fill(text);
  for (const [i, letter] of ["A", "B", "C", "D"].entries()) await page.getByLabel(`Option ${letter}`).fill(options[i]);
  await page.getByRole("radio", { name: `${correct} is correct` }).check();
}

test("on a phone: create, edit, reorder, unpublish, publish and delete", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  const host = await hostSession();
  const set = await makeSet(host);
  await openAs(page, host, `/sets/${set}`);
  await expect(page.getByText("No questions yet. Add your first one.")).toBeVisible();

  await page.getByRole("button", { name: "Add a question" }).click();
  await fillQuestion(page, "Capital of France?", ["Paris", "Rome", "paris", "Madrid"], "A");
  await page.getByRole("button", { name: "Add question" }).click();
  await expect(page.getByText("Option C is the same as option A.")).toBeVisible();
  await page.getByLabel("Option C").fill("Berlin");
  await page.getByRole("button", { name: "Add question" }).click();
  await expect(page.getByText("Question added.")).toBeVisible();
  await fillQuestion(page, "2 + 2?", ["3", "4", "5", "22"], "B");
  await page.getByRole("button", { name: "Add question" }).click();
  await expect(headings(page)).toHaveText(["1. Capital of France?", "2. 2 + 2?"]);
  await page.getByRole("button", { name: "Done" }).click();
  await expect(page.getByRole("listitem").filter({ hasText: "Paris" }).last()).toContainText("Correct");

  await page.getByRole("button", { name: "Edit question 2" }).click();
  await page.getByLabel("Explanation (optional)").fill("Two pairs.");
  await page.getByRole("button", { name: "Save question" }).click();
  await expect(page.getByText("Explanation: Two pairs.")).toBeVisible();

  await page.getByRole("button", { name: "Move question 2 up" }).click();
  await expect(headings(page)).toHaveText(["1. 2 + 2?", "2. Capital of France?"]);
  await expect(page.getByText("Moved to position 1 of 2.")).toBeVisible();

  await page.getByRole("button", { name: "Make draft: question 1" }).click();
  await expect(page.getByText("1 question changed to draft.")).toBeVisible();
  await expect.poll(() => saved(set)).toEqual(["2 + 2? draft", "Capital of France? published"]);
  await page.getByRole("button", { name: "Publish question 1" }).click();
  await expect(page.getByText("1 question published.")).toBeVisible();

  await page.getByRole("button", { name: "Delete question 2" }).click();
  await page.getByRole("button", { name: "Keep it" }).click();
  await page.getByRole("button", { name: "Delete question 2" }).click();
  await page.getByRole("button", { name: "Delete question", exact: true }).click();
  await expect(page.getByText("Question deleted.")).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);

  await page.reload();
  await expect(headings(page)).toHaveText(["1. 2 + 2?"]);
  expect(await saved(set)).toEqual(["2 + 2? published"]);
});

test("quick repeated moves end in the right order and keep focus", async ({ page }) => {
  const host = await hostSession();
  const set = await makeSet(host, ["published", "published", "published", "published"]);
  await openAs(page, host, `/sets/${set}`);
  await page.getByRole("button", { name: "Move question 4 up" }).focus();
  for (let i = 0; i < 4; i++) await page.keyboard.press("Enter"); // one more than there is room for
  await expect(headings(page)).toHaveText(["1. Q4", "2. Q1", "3. Q2", "4. Q3"]);
  await expect(page.getByRole("button", { name: "Move question 1 up" })).toBeFocused();
  await expect.poll(() => saved(set)).toEqual(["Q4 published", "Q1 published", "Q2 published", "Q3 published"]);
});

test("review drafts: publish selected, then all", async ({ page }) => {
  const host = await hostSession();
  const set = await makeSet(host, ["draft", "published", "draft", "draft"]);
  await openAs(page, host, `/sets/${set}`);
  await page.getByRole("button", { name: "Drafts to review (3)" }).click();
  await expect(headings(page)).toHaveText(["1. Q1", "3. Q3", "4. Q4"]);
  await expect(page.getByText("From your document: Quote 1")).toBeVisible();
  await expect(page.getByRole("button", { name: /Move question/ })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Publish selected (0)" })).toBeDisabled();
  if (process.env.SHOT) await page.screenshot({ path: `${process.env.SHOT}/desk.png`, fullPage: true });
  await page.getByRole("checkbox", { name: "Select question 3" }).check();
  await page.getByRole("button", { name: "Publish selected (1)" }).click();
  await expect(headings(page)).toHaveText(["1. Q1", "4. Q4"]);
  expect(await saved(set)).toEqual(["Q1 draft", "Q2 published", "Q3 published", "Q4 draft"]);
  await page.getByRole("button", { name: "Publish all" }).click();
  await expect(page.getByText("No drafts to review.")).toBeVisible();
  expect(await saved(set)).toEqual(["Q1 published", "Q2 published", "Q3 published", "Q4 published"]);
});

test("a change that fails shows why and reloads the list", async ({ page }) => {
  const host = await hostSession();
  const set = await makeSet(host, ["published", "published"]);
  await openAs(page, host, `/sets/${set}`);
  await expect(headings(page)).toHaveCount(2);
  await (await apiFor(host))("POST", `/api/sets/${set}/questions`, { text: "From another tab", options: ["a", "b", "c", "d"], correctIndex: 0 });
  await page.getByRole("button", { name: "Move question 2 up" }).click();
  await expect(page.getByText("The questions changed. Reload and try again.")).toBeVisible();
  await expect(headings(page)).toHaveText(["1. Q1", "2. Q2", "3. From another tab"]);
});

test("rename, move and delete the set", async ({ page }) => {
  const host = await hostSession();
  const set = await makeSet(host, ["published"]);
  await openAs(page, host, "/dashboard");
  await page.getByRole("link", { name: "Unit 3" }).click();
  await page.getByRole("button", { name: "Set details" }).click();
  await page.getByLabel("Set name").fill("Unit 4");
  await page.getByRole("button", { name: "New topic" }).click();
  await page.getByLabel("Topic name").fill("Optics");
  await page.getByRole("button", { name: "Add topic" }).click();
  await expect(page.getByLabel("Topic", { exact: true }).locator("option:checked")).toHaveText("Optics");
  await page.getByRole("button", { name: "Save details" }).click();
  await expect(page.getByRole("heading", { name: "Unit 4" })).toBeVisible();
  await page.reload();
  await expect(page.getByRole("region", { name: "Set details" })).toContainText("Optics");

  await page.getByRole("button", { name: "Set details" }).click();
  await page.getByRole("button", { name: "Delete set" }).click();
  await page.getByRole("button", { name: "Delete set and questions" }).click();
  await expect(page).toHaveURL(/\/dashboard$/);
  await expect(page.getByText("No sets of your own yet.")).toBeVisible();
  expect(await saved(set)).toEqual([]);
});

test("only the owner can open a private set", async ({ page, browser }) => {
  const set = await makeSet(await hostSession(), ["published"]);
  for (const other of [await hostSession(), await hostSession("admin@test.dev")]) {
    await page.context().clearCookies();
    expect((await openAs(page, other, `/sets/${set}`))!.status()).toBe(404);
  }
  expect((await page.goto("/sets/not-an-id"))!.status()).toBe(404);
  const guest = await (await browser.newContext()).newPage();
  await openAs(guest, await guestSession(), `/sets/${set}`);
  await expect(guest).toHaveURL(/\/login$/);
});

test("an admin edits a general set, and a host can't open it", async ({ page }) => {
  const ad = await hostSession("admin@test.dev");
  const set = await makeSet(ad, ["draft"], true);
  await openAs(page, ad, `/sets/${set}`);
  await page.getByRole("button", { name: "Publish question 1" }).click();
  await expect(page.getByText("1 question published.")).toBeVisible();
  await page.getByRole("button", { name: "Edit question 1" }).click();
  await page.getByLabel("Question", { exact: true }).fill("Edited");
  await page.getByRole("button", { name: "Save question" }).click();
  await expect(headings(page)).toHaveText(["1. Edited"]);
  await page.context().clearCookies();
  expect((await openAs(page, await hostSession(), `/sets/${set}`))!.status()).toBe(404);
});
