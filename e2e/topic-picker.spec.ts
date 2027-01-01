import { test, expect, type Page } from "@playwright/test";
import { admin, apiFor, guestSession, hostSession, unique, type Session } from "./helpers";

const generalIds: string[] = [];
test.afterAll(async () => { await admin.from("topics").delete().in("id", generalIds); });

async function openAs(page: Page, session: Session) {
  await page.context().addCookies(session.cookies);
  await page.goto("/sets/new");
}
async function makeGeneral(name: string) {
  const api = await apiFor(await hostSession("admin@test.dev"));
  const { body } = await api("POST", "/api/topics", { name, icon: "flask", general: true });
  generalIds.push(body.topic.id);
}

test("host adds a topic without leaving the form", async ({ page }) => {
  const session = await hostSession();
  await openAs(page, session);
  await page.getByLabel("Set name").fill("Unit 3");
  await page.getByRole("button", { name: "New topic" }).click();
  await page.getByRole("radio", { name: "Physics" }).check();
  await page.getByLabel("Topic name").fill("Optics");
  await page.getByLabel("Topic name").press("Enter");
  await expect(page.getByLabel("Topic", { exact: true }).locator("option:checked")).toHaveText("Optics");
  await expect(page.getByLabel("Set name")).toHaveValue("Unit 3");
  await page.getByRole("button", { name: "Create set" }).click();
  await expect(page.getByRole("heading", { name: "Unit 3" })).toBeVisible();
  const { data } = await session.db.from("question_sets").select("name, origin, topics(name, icon)");
  expect(data).toEqual([{ name: "Unit 3", origin: "manual", topics: { name: "Optics", icon: "atom" } }]);
});

test("a general topic's name is refused with a message, then picked from the list", async ({ page }) => {
  const name = unique("Chemistry");
  await makeGeneral(name);
  await openAs(page, await hostSession());
  await page.getByRole("button", { name: "New topic" }).click();
  await expect(page.getByLabel("General (visible to everyone)")).toHaveCount(0);
  await page.getByLabel("Topic name").fill(name.toLowerCase());
  await page.getByRole("button", { name: "Add topic" }).click();
  await expect(page.getByText(`${name} already exists — pick it from the list.`)).toBeVisible();
  await page.getByRole("button", { name: "Cancel" }).click();
  await page.getByLabel("Topic", { exact: true }).selectOption(name);
  await page.getByLabel("Set name").fill("My notes");
  await page.getByRole("button", { name: "Create set" }).click();
  await expect(page.getByRole("heading", { name: "My notes" })).toBeVisible();
});

test("admin creates a general topic and a general set", async ({ page }) => {
  const name = unique("Biology");
  await openAs(page, await hostSession("admin@test.dev"));
  await page.getByRole("button", { name: "New topic" }).click();
  await page.getByLabel("Topic name").fill(name);
  await page.getByLabel("General (visible to everyone)").check();
  await page.getByRole("button", { name: "Add topic" }).click();
  await page.getByLabel("General set (every host can play it)").check();
  await page.getByLabel("Set name").fill("Cells");
  await page.getByRole("button", { name: "Create set" }).click();
  await expect(page.getByRole("heading", { name: "Cells" })).toBeVisible();
  const { data } = await admin.from("topics").select("id, owner_id, question_sets(name, is_general)").eq("name", name).single();
  generalIds.push(data!.id);
  expect(data).toMatchObject({ owner_id: null, question_sets: [{ name: "Cells", is_general: true }] });
});

test("guests and signed-out visitors go to login", async ({ page }) => {
  await page.goto("/sets/new");
  await expect(page).toHaveURL(/\/login$/);
  await openAs(page, await guestSession());
  await expect(page).toHaveURL(/\/login$/);
});

test("the picker fits a 360 px phone", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await openAs(page, await hostSession());
  await page.getByRole("button", { name: "New topic" }).click();
  await expect(page.getByLabel("Topic name")).toBeFocused();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
  if (process.env.SHOT) {
    await page.screenshot({ path: `${process.env.SHOT}/phone.png`, fullPage: true });
    await page.setViewportSize({ width: 1000, height: 800 });
    await page.screenshot({ path: `${process.env.SHOT}/desk.png`, fullPage: true });
  }
  const box = await page.getByRole("radio", { name: "Chemistry" }).boundingBox();
  expect(Math.min(box!.width, box!.height)).toBeGreaterThanOrEqual(40);
});
