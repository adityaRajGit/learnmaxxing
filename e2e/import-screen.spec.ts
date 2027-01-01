import { test, expect, type BrowserContext } from "@playwright/test";
import { admin, unique } from "./helpers";
import { fixture, forgetRuns, importer, mimeOf, remember, requireFakeClaude } from "./import-helpers";

test.beforeAll(requireFakeClaude);
test.afterAll(forgetRuns);
const generalTopics: string[] = [];
test.afterAll(async () => { await admin.from("topics").delete().in("id", generalTopics); });

const upload = (file: { name: string; bytes: Buffer }) => ({ name: file.name, mimeType: mimeOf(file.name) ?? "", buffer: file.bytes });
const notes = { name: "Unit 3.txt", bytes: Buffer.from("Oxygen is produced at the anode.") };

async function hostPage(context: BrowserContext, email?: string) {
  const host = await importer(email);
  await context.addCookies(host.session.cookies);
  const page = await context.newPage();
  // So that the runs started on the page are removed afterwards.
  page.on("response", async (res) => { if (res.status() === 201 && res.url().endsWith("/api/documents")) remember((await res.json()).id); });
  return { ...host, page };
}

test("from a Word file to published questions", async ({ context }) => {
  const { page } = await hostPage(context);
  await page.goto("/dashboard");
  await expect(page.getByText("AI imports left: 3 of 3")).toBeVisible();
  await page.getByRole("link", { name: "Import document" }).click();
  await expect(page.getByRole("heading", { name: "Import document" })).toBeVisible();

  // A computer without Word gives a .docx no type.
  await page.getByLabel("PDF, DOCX or TXT file").setInputFiles({ ...upload(fixture("notes.docx")), mimeType: "" });
  await expect(page.getByLabel("Set name")).toHaveValue("notes");
  await page.getByRole("button", { name: "New topic" }).click();
  await page.getByLabel("Topic name").fill("Electrolysis");
  await page.getByRole("button", { name: "Add topic" }).click();
  await expect(page.getByLabel("Topic", { exact: true }).locator("option:checked")).toHaveText("Electrolysis"); // saved and chosen
  await page.getByLabel("Set name").fill("Prof's Unit 3 notes");
  await page.getByLabel("Questions (5 to 30)").fill("10");
  await page.getByLabel("Difficulty").selectOption("hard");
  await page.getByLabel("Instructions (optional)").fill("test: slow");
  await page.getByRole("button", { name: "Generate questions" }).click();
  await expect(page.getByRole("status")).toContainText("Generating questions…");
  await expect(page.getByLabel("Set name")).toBeDisabled();

  await expect(page.getByRole("heading", { name: "Your questions are ready" })).toBeFocused({ timeout: 15_000 });
  await expect(page.getByText("Prof's Unit 3 notes: 10 questions added as drafts.")).toBeVisible();
  await page.getByRole("link", { name: "Review the drafts" }).click();
  await expect(page.getByRole("button", { name: "Drafts to review (10)" })).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByText("From your document: Electrolysis splits water into hydrogen and oxygen.").first()).toBeVisible();
  await page.getByRole("button", { name: "Publish all" }).click();
  await expect(page.getByText("10 questions published.")).toBeVisible();

  await page.goto("/dashboard");
  await expect(page.getByText("AI imports left: 2 of 3")).toBeVisible();
  const row = page.getByRole("region", { name: "Recent imports" }).getByRole("listitem");
  await expect(row).toContainText("notes.docx");
  await expect(row).toContainText("10 questions added as drafts.");
  await expect(row.getByRole("link", { name: "Prof's Unit 3 notes" })).toBeVisible();
});

test("after a failure the form is still filled in, and trying again works", async ({ context }) => {
  const { page, topic } = await hostPage(context);
  await page.goto("/sets/import/document");
  const file = page.getByLabel("PDF, DOCX or TXT file");
  await file.setInputFiles({ name: "Week 1.pptx", mimeType: "", buffer: Buffer.from("PK") });
  await expect(page.locator("p[role=alert]").last()).toHaveText("Save your slides as PDF first.");
  await file.setInputFiles(upload(notes));
  await expect(page.getByText("Save your slides as PDF first.")).toHaveCount(0);
  await page.getByLabel("Topic", { exact: true }).selectOption(topic.id);
  await page.getByLabel("Instructions (optional)").fill("test: outage");
  await page.getByRole("button", { name: "Generate questions" }).click();
  await expect(page.getByText("AI service busy. Try again. Import refunded.")).toBeVisible({ timeout: 15_000 });
  await expect(page.getByText("AI imports left: 3 of 3")).toBeVisible();

  await expect(page.getByLabel("Set name")).toHaveValue("Unit 3");
  await page.getByLabel("Instructions (optional)").fill("test: partial");
  await page.getByRole("button", { name: "Generate questions" }).click();
  await expect(page.getByText("8 of 10 questions passed checks and were added as drafts.")).toBeVisible({ timeout: 15_000 });
});

test("the host can leave: the dashboard and the set show when it is done", async ({ context }) => {
  const { page: dashboard, start, run } = await hostPage(context);
  const id = await start(notes, "test: slow");
  const set = (await run(id)).set!;
  const editor = await context.newPage();
  await Promise.all([dashboard.goto("/dashboard"), editor.goto(`/sets/${set.id}`)]);
  const row = dashboard.getByRole("region", { name: "Recent imports" }).getByRole("listitem");
  await expect(row).toContainText("Generating questions…");
  await expect(editor.getByText("Generating questions…")).toBeVisible();
  await editor.getByRole("button", { name: "Add a question" }).click();
  await editor.getByLabel("Question", { exact: true }).fill("My own question");

  await expect(row).toContainText("5 questions added as drafts.", { timeout: 15_000 });
  await expect(dashboard.getByText("AI imports left: 2 of 3")).toBeVisible();
  await expect(editor.getByRole("button", { name: "Drafts to review (5)" })).toBeVisible();
  await expect(editor.getByLabel("Question", { exact: true })).toHaveValue("My own question"); // what was being typed stays
});

test("if it fails while the host looks at the set, the editor says that the set is gone", async ({ context }) => {
  const { page, upload: send, api, run } = await hostPage(context);
  const id = await send(notes);
  const setId = (await run(id)).set!.id;
  await admin.from("documents").update({ status: "generating", generating_started_at: new Date().toISOString() }).eq("id", id);
  await page.goto(`/sets/${setId}`);
  await expect(page.getByText("Generating questions…")).toBeVisible();
  await admin.from("documents").update({ generating_started_at: new Date(Date.now() - 301_000).toISOString() }).eq("id", id);
  await expect(page.getByText("Generation timed out. Try again. No import used.")).toBeVisible();
  await expect(page.getByText("This set was still empty, so it is gone.")).toBeVisible();
  expect((await api("GET", `/api/sets/${setId}/questions`)).status).toBe(404);
});

test("recent imports say what each one cost, and after 3 the form is off", async ({ context }) => {
  const { page, session } = await hostPage(context);
  const { data: { user } } = await session.db.auth.getUser();
  const now = Date.now();
  const rows = [
    { filename: "1 oldest.pdf", status: "done", generated_count: 10, quota_counted_at: new Date().toISOString() },
    { filename: "2 deleted.pdf", status: "done", generated_count: 7, quota_counted_at: new Date().toISOString() },
    { filename: "3 refused.pdf", status: "failed", error: "The AI declined to process this document.", quota_counted_at: new Date().toISOString() },
    { filename: "4 outage.pdf", status: "failed", error: "AI service busy. Try again.", quota_refunded_at: new Date().toISOString() },
    { filename: "5 large.pdf", status: "failed", error: "Too large. Split it and import a section." },
    { filename: "6 waiting.pdf", status: "uploaded" },
  ];
  const { data, error } = await admin.from("documents").insert(rows.map((r, i) => ({
    error: null, generated_count: null, quota_counted_at: null, quota_refunded_at: null,
    ...r, owner_id: user!.id, settings: { count: 10 }, created_at: new Date(now + (i - 9) * 1000).toISOString(),
  }))).select("id");
  expect(error).toBeNull();
  data!.forEach((d) => remember(d.id));

  await page.goto("/dashboard");
  const items = page.getByRole("region", { name: "Recent imports" }).getByRole("listitem");
  await expect(items).toHaveCount(5); // newest first, without the oldest
  await expect(items).toContainText([
    /6 waiting\.pdf.*Uploading…/, /5 large\.pdf.*Split it and import a section\. No import used\./, /4 outage\.pdf.*busy\. Try again\. Import refunded\./,
    /3 refused\.pdf.*declined to process this document\. Counted as an import\./, /2 deleted\.pdf.*Set deleted.*7 of 10 questions passed checks/,
  ]);
  await expect(page.getByText("AI imports left: 0 of 3")).toBeVisible();
  await page.goto("/sets/import/document");
  await expect(page.getByText("You've used all 3 AI imports.")).toBeVisible();
  await expect(page.getByRole("button", { name: "Generate questions" })).toBeDisabled();
  await expect(page.getByLabel("PDF, DOCX or TXT file")).toBeDisabled();
});

test("an admin has no limit and can make a general set", async ({ context }) => {
  const { page, api } = await hostPage(context, "admin@test.dev");
  const { topic } = (await api("POST", "/api/topics", { name: unique("General chemistry"), general: true })).body;
  generalTopics.push(topic.id);
  await page.goto("/sets/import/document");
  await expect(page.getByText("AI imports left")).toHaveCount(0);
  await page.getByLabel("PDF, DOCX or TXT file").setInputFiles(upload(fixture("notes.pdf")));
  await page.getByLabel("Topic", { exact: true }).selectOption(topic.id);
  await page.getByLabel("General set (every host can play it)").check();
  await page.getByRole("button", { name: "Generate questions" }).click();
  await expect(page.getByRole("heading", { name: "Your questions are ready" })).toBeVisible({ timeout: 15_000 });
  const { data } = await admin.from("question_sets").select("name, is_general, origin").eq("topic_id", topic.id);
  expect(data).toEqual([{ name: "notes", is_general: true, origin: "ai" }]);
});

test("the form works with the keyboard and fits a phone", async ({ browser }) => {
  const context = await browser.newContext({ viewport: { width: 360, height: 640 } });
  const { page } = await hostPage(context);
  for (const path of ["/sets/import/document", "/dashboard"]) {
    await page.goto(path);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(360);
  }
  await page.goto("/sets/import/document");
  await page.getByLabel("Difficulty").focus();
  await page.keyboard.press("Tab");
  await expect(page.getByLabel("Instructions (optional)")).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(page.getByRole("button", { name: "Generate questions" })).toBeFocused();
  await context.close();
});
