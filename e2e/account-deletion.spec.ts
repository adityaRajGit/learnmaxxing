import { test, expect } from "@playwright/test";
import { admin, CORRECT, gameWith, openGame, type Session } from "./helpers";

// There is no button for this. The site owner deletes accounts in Supabase, which does the same as here.
async function deleteAccount(session: Session) {
  const { data: { user } } = await session.db.auth.getUser();
  expect((await admin.auth.admin.deleteUser(user!.id)).error).toBeNull();
  return user!.id;
}

test("a past game survives for the others when its host and a player delete their accounts", async ({ browser }) => {
  const game = await gameWith("Ann", "Ben");
  const [ann, ben] = game.players;
  const { error } = await admin.from("answers").insert([[ann, 0], [ben, CORRECT]].map(([p, choice]) => ({
    game_id: game.id, player_id: (p as typeof ann).id, question_index: 0, choice_index: choice, is_correct: choice === CORRECT, response_ms: 1000, points: choice === CORRECT ? 975 : 0,
  })));
  expect(error).toBeNull();
  await admin.from("game_players").update({ score: 975, correct_count: 1, total_response_ms: 1000 }).eq("id", ben.id);
  await game.set({ status: "finished", current_index: 2, phase_deadline: null, finished_at: new Date().toISOString() });

  const hostId = await deleteAccount(game.hostSession);
  await deleteAccount(ben.session);
  expect((await admin.from("topics").select("id").eq("owner_id", hostId)).data).toEqual([]); // private topics and sets go

  const page = await openGame(browser, ann.session, game.code);
  await expect(page.getByRole("table", { name: "Final ranking" }).getByRole("row").nth(1)).toHaveText(/^1Ben9751\/3/);
  await page.getByRole("tab", { name: "Review" }).click();
  const first = page.getByRole("list", { name: "Questions" }).locator("> li").first();
  await expect(first).toContainText("Which gas is produced at the anode in experiment 1?");
  await expect(first).toContainText("1 of 3 right");
  await page.goto("/dashboard");
  await expect(page.getByRole("region", { name: "Recent games" }).getByRole("link")).toContainText("Winner: Ben");
});
