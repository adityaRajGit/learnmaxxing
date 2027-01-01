import { test, expect, type Page } from "@playwright/test";
import { admin, apiFor, guestSession, hostSession, unique, type Session } from "./helpers";

const generalTopics: string[] = [];
test.afterAll(async () => { await admin.from("topics").delete().in("id", generalTopics); });

const HEADER = "question,option_a,option_b,option_c,option_d,correct,explanation";
const file = (rows: string[], name = "Unit 3.csv") => ({ name, mimeType: "text/csv", buffer: Buffer.from([HEADER, ...rows].join("\n")) });
const good = (n: number) => Array.from({ length: n }, (_, i) => `Question ${i + 1}?,a,b,c,d,B,`);

async function openAs(page: Page, session: Session) {
  await page.context().addCookies(session.cookies);
  await page.goto("/dashboard");
  await page.getByRole("link", { name: "Import CSV" }).click();
  await expect(page.getByRole("heading", { name: "Import CSV" })).toBeVisible();
}
async function addTopic(page: Page, name: string, general = false) {
  await page.getByRole("button", { name: "New topic" }).click();
  await page.getByLabel("Topic name").fill(name);
  if (general) await page.getByLabel("General (visible to everyone)").check();
  await page.getByRole("button", { name: "Add topic" }).click();
  await expect(page.getByLabel("Topic", { exact: true }).locator("option:checked")).toHaveText(name);
}

test("a 30-row file with one bad row creates nothing, and works once fixed", async ({ page }) => {
  const host = await hostSession();
  await openAs(page, host);
  const rows = good(30);
  rows[5] = "Question 6?,a,b,c,d,E,";
  await page.getByLabel("CSV file").setInputFiles(file(rows));
  await expect(page.getByLabel("Set name")).toHaveValue("Unit 3");
  await addTopic(page, "Geography");
  await page.getByRole("button", { name: "Check file" }).click();
  await expect(page.getByText('Row 7: correct must be A–D (got "E")')).toBeVisible();
  await expect(page.getByRole("button", { name: "Create set" })).toHaveCount(0);

  // Skipping the screen doesn't get around it.
  const api = await apiFor(host);
  const { data: [topic] } = await host.db.from("topics").select("id").not("owner_id", "is", null) as { data: { id: string }[] };
  const direct = await api("POST", "/api/csv/import", { csv: [HEADER, ...rows].join("\n"), topicId: topic.id, name: "Sneak" });
  expect(direct).toMatchObject({ status: 400, body: { details: ['Row 7: correct must be A–D (got "E")'] } });
  expect((await host.db.from("question_sets").select("id")).data).toEqual([]);

  rows[5] = 'Which city?,"Paris, France",b,c,d,a,"Since 987, roughly."';
  await page.getByLabel("CSV file").setInputFiles(file(rows));
  await page.getByRole("button", { name: "Check file" }).click();
  await expect(page.getByText("30 questions ready to import.")).toBeVisible();
  await expect(page.getByRole("region", { name: "Preview" }).getByText(/^Question \d\?$/)).toHaveCount(5);
  await page.getByRole("button", { name: "Create set" }).click();

  await expect(page.getByRole("heading", { name: "Unit 3" })).toBeVisible();
  await expect(page.getByText("Paris, France")).toBeVisible();
  await expect(page.getByRole("button", { name: "Drafts to review (0)" })).toBeVisible();
  const { data } = await host.db.from("question_sets").select("name, origin, questions(text, options, status, position)").order("position", { referencedTable: "questions" });
  expect(data).toMatchObject([{ name: "Unit 3", origin: "csv" }]);
  const questions = data![0].questions;
  expect(questions).toHaveLength(30);
  expect(questions[5]).toEqual({ text: "Which city?", options: ["Paris, France", "b", "c", "d"], status: "published", position: 5 });
  expect(questions.every((q) => q.status === "published")).toBe(true);
});

test("the template downloads and imports as it is", async ({ page }) => {
  await openAs(page, await hostSession());
  const [download] = await Promise.all([page.waitForEvent("download"), page.getByRole("link", { name: "Download the template" }).click()]);
  await page.getByLabel("CSV file").setInputFiles(await download.path().then(async (p) => ({
    name: download.suggestedFilename(), mimeType: "text/csv", buffer: (await import("node:fs")).readFileSync(p),
  })));
  await addTopic(page, "Templates");
  await page.getByRole("button", { name: "Check file" }).click();
  await expect(page.getByText("3 questions ready to import.")).toBeVisible();
});

test("files that are too big or not UTF-8 are refused, and a typed name is kept", async ({ page }) => {
  await openAs(page, await hostSession());
  await addTopic(page, "Files");
  await page.getByLabel("Set name").fill("My name");
  await page.getByLabel("CSV file").setInputFiles({ name: "big.csv", mimeType: "text/csv", buffer: Buffer.alloc(1024 * 1024 + 1, "a") });
  await expect(page.getByLabel("Set name")).toHaveValue("My name");
  await page.getByRole("button", { name: "Check file" }).click();
  await expect(page.getByText("The file is bigger than 1 MB.")).toBeVisible();
  await page.getByLabel("CSV file").setInputFiles({ name: "latin1.csv", mimeType: "text/csv", buffer: Buffer.from(`${HEADER}\nCaf\u00e9?,a,b,c,d,A,`, "latin1") });
  await page.getByRole("button", { name: "Check file" }).click();
  await expect(page.getByText(/isn't UTF-8 text/)).toBeVisible();
});

test("an admin imports a general set; a host can't", async ({ page }) => {
  const ad = await hostSession("admin@test.dev");
  const topic = unique("Geography");
  await openAs(page, ad);
  await page.getByLabel("CSV file").setInputFiles(file(good(2), "Official.csv"));
  await addTopic(page, topic, true);
  await page.getByLabel("General set (every host can play it)").check();
  await page.getByRole("button", { name: "Check file" }).click();
  await page.getByRole("button", { name: "Create set" }).click();
  await expect(page.getByRole("heading", { name: "Official" })).toBeVisible();
  const { data } = await admin.from("topics").select("id, question_sets(name, is_general, origin)").eq("name", topic).single();
  generalTopics.push(data!.id);
  expect(data!.question_sets).toEqual([{ name: "Official", is_general: true, origin: "csv" }]);
  const host = await apiFor(await hostSession());
  expect((await host("POST", "/api/csv/import", { csv: [HEADER, ...good(1)].join("\n"), topicId: data!.id, name: "G", general: true })).status).toBe(403);
});

test("guests and signed-out visitors can't import", async ({ page }) => {
  const guest = await guestSession();
  for (const api of [await apiFor(guest), await apiFor()]) {
    expect((await api("POST", "/api/csv/preview", { csv: HEADER })).status).toBe(401);
    expect((await api("POST", "/api/csv/import", { csv: HEADER })).status).toBe(401);
  }
  await page.context().addCookies(guest.cookies);
  await page.goto("/sets/import");
  await expect(page).toHaveURL(/\/login$/);
});

test("the import page fits a 360 px phone", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await openAs(page, await hostSession());
  await page.getByLabel("CSV file").setInputFiles(file([`${"W".repeat(400)},${"M".repeat(200)},b,c,d,A,`], `${"n".repeat(90)}.csv`));
  await addTopic(page, "Phones");
  await page.getByRole("button", { name: "Check file" }).click();
  await expect(page.getByText("1 question ready to import.")).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
});
