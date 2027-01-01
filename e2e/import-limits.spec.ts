import { test, expect } from "@playwright/test";
import { admin, apiFor, hostSession } from "./helpers";
import { forgetRuns, remember } from "./import-helpers";

test.afterAll(forgetRuns);

async function hostWithRuns() {
  const session = await hostSession();
  const api = await apiFor(session);
  const { data: { user } } = await session.db.auth.getUser();
  const { topic } = (await api("POST", "/api/topics", { name: "Limits" })).body;
  const create = () => api("POST", "/api/documents", { filename: "a.txt", size: 5, topicId: topic.id, name: "Notes" });
  const change = async (id: string, row: object) => expect((await admin.from("documents").update(row).eq("id", id)).error).toBeNull();
  const run = async (id: string) => (await api("GET", `/api/documents/${id}`)).body.run;
  return { session, api, userId: user!.id, create, change, run };
}

test("5 runs at once with 1 import left: exactly one counts", async () => {
  const { create, change, userId } = await hostWithRuns();
  const ids = await Promise.all(Array.from({ length: 5 }, async () => remember((await create()).body.id)));
  const { error } = await admin.from("documents").insert([1, 2].map(() => ({ owner_id: userId, filename: "old.txt", status: "done", settings: { count: 5 }, quota_counted_at: new Date().toISOString() })));
  expect(error).toBeNull();
  await Promise.all(ids.map((id) => change(id, { status: "generating", generating_started_at: new Date().toISOString() })));
  const results = await Promise.all(ids.map((id) => admin.rpc("claim_import", { p_id: id, p_per_user: 3, p_per_day: 1_000_000 })));
  expect(results.map((r) => r.error?.message ?? "ok").sort()).toEqual(["ok", "user_limit", "user_limit", "user_limit", "user_limit"]);
  expect(await create()).toMatchObject({ status: 403, body: { error: "You've used all 3 AI imports." } });
});

test("a stuck run is ended and refunded when its status is read, and its file and empty set go", async () => {
  const { session, create, change, run } = await hostWithRuns();
  const { id, path } = (await create()).body;
  remember(id);
  expect((await session.db.storage.from("documents").upload(path, new Blob(["Acids"], { type: "text/plain" }))).error).toBeNull();
  const ago = (s: number) => new Date(Date.now() - s * 1000).toISOString();
  await change(id, { status: "generating", generating_started_at: ago(200), quota_counted_at: ago(190) });
  expect(await run(id)).toMatchObject({ status: "generating", quota: "counted" });
  await change(id, { generating_started_at: ago(301) });
  expect(await run(id)).toMatchObject({ status: "failed", error: "Generation timed out. Try again.", quota: "refunded", set: null });
  await expect.poll(async () => (await admin.from("documents").select("storage_path").eq("id", id).single()).data!.storage_path).toBeNull();
  expect((await admin.storage.from("documents").download(path)).error).not.toBeNull();
});
