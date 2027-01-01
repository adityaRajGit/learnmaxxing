import { test, expect } from "@playwright/test";
import { admin, apiFor, guestSession, hostSession, newEmail, playerRow } from "./helpers";

const question = { text: "Q?", options: ["a", "b", "c", "d"], correctIndex: 0 };

test("Start game on a topic opens a new game with the host in it", async ({ page }) => {
  const email = newEmail();
  const host = await hostSession(email);
  const api = await apiFor(host);
  const { topic } = (await api("POST", "/api/topics", { name: "Optics" })).body;
  const { set } = (await api("POST", "/api/sets", { topicId: topic.id, name: "Lenses" })).body;
  for (let i = 0; i < 3; i++) await api("POST", `/api/sets/${set.id}/questions`, question);
  const { questions } = (await api("GET", `/api/sets/${set.id}/questions`)).body;
  await api("POST", `/api/sets/${set.id}/questions/status`, { ids: [questions[0].id], status: "draft" });

  await page.context().addCookies(host.cookies);
  await page.goto("/dashboard");
  await page.getByRole("button", { name: "Start game: Optics" }).click();
  await expect(page).toHaveURL(/\/play\/[A-HJKMNP-Z2-9]{6}$/);
  await expect(playerRow(page, `${email.split("@")[0]} (host, you)`)).toBeVisible();

  const code = page.url().slice(-6);
  const { data } = await admin.from("games").select("status, question_count, time_per_question_sec, set_ids, topic_id, game_players(nickname)").eq("code", code).single();
  expect(data).toEqual({
    status: "lobby", question_count: 2, time_per_question_sec: 20, set_ids: [set.id], topic_id: topic.id,
    game_players: [{ nickname: email.split("@")[0] }],
  });
});

test("a topic whose questions were unpublished since the page loaded shows why", async ({ page }) => {
  const host = await hostSession();
  const api = await apiFor(host);
  const { topic } = (await api("POST", "/api/topics", { name: "Optics" })).body;
  const { set } = (await api("POST", "/api/sets", { topicId: topic.id, name: "Lenses" })).body;
  await api("POST", `/api/sets/${set.id}/questions`, question);
  await page.context().addCookies(host.cookies);
  await page.goto("/dashboard");
  await expect(page.getByRole("button", { name: "Start game: Optics" })).toBeEnabled();
  await api("POST", `/api/sets/${set.id}/questions/status`, { ids: "all", status: "draft" });
  await page.getByRole("button", { name: "Start game: Optics" }).click();
  await expect(page.getByText("No playable questions in this topic.")).toBeVisible();
});

test("guests, visitors and other hosts can't start a game on a topic", async () => {
  const api = await apiFor(await hostSession());
  const { topic } = (await api("POST", "/api/topics", { name: "Optics" })).body;
  expect((await (await apiFor(await guestSession()))("POST", "/api/games", { topicId: topic.id })).status).toBe(401);
  expect((await (await apiFor())("POST", "/api/games", { topicId: topic.id })).status).toBe(401);
  expect((await (await apiFor(await hostSession()))("POST", "/api/games", { topicId: topic.id })).status).toBe(404);
  expect((await api("POST", "/api/games", {})).status).toBe(404);
});

test("an unknown code says so", async ({ page }) => {
  await page.goto("/play/222222");
  await expect(page.getByRole("heading", { name: "Game not found." })).toBeVisible();
});
