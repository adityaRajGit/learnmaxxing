import { test, expect } from "@playwright/test";
import { admin, apiFor, guestSession, hostSession, unique } from "./helpers";

async function hostWithTopic() {
  const session = await hostSession();
  const api = await apiFor(session);
  const { topic } = (await api("POST", "/api/topics", { name: "Acids" })).body;
  const create = (change = {}) => api("POST", "/api/documents", { filename: "Unit 3.txt", size: 5, topicId: topic.id, name: "Unit 3", ...change });
  const upload = (path: string) => session.db.storage.from("documents").upload(path, new Blob(["Acids"], { type: "text/plain" }));
  return { session, api, topicId: topic.id as string, create, upload };
}

test("a host creates a run and uploads its file, which nobody can read", async () => {
  const { session, api, create, upload } = await hostWithTopic();
  const { status, body } = await create({ count: 5 });
  expect(status).toBe(201);
  expect((await upload(body.path)).error).toBeNull();
  expect(await api("GET", `/api/documents/${body.id}`)).toMatchObject({
    status: 200, body: { run: { status: "uploaded", filename: "Unit 3.txt", requested: 5, saved: null, error: null, set: { name: "Unit 3" } } },
  });
  const files = session.db.storage.from("documents");
  expect((await upload(body.path)).error, "no second upload").not.toBeNull();
  expect((await files.download(body.path)).error).not.toBeNull();
  expect((await fetch(files.getPublicUrl(body.path).data.publicUrl)).ok).toBe(false);
  await files.remove([body.path]);
  expect((await admin.storage.from("documents").download(body.path)).error, "only the server removes files").toBeNull();
  await admin.storage.from("documents").remove([body.path]);
});

test("another host or a guest can't upload to a run, read it, or import", async () => {
  const mine = await hostWithTopic();
  const { body } = await mine.create();
  const other = await hostWithTopic();
  expect((await other.upload(body.path)).error).not.toBeNull();
  expect((await other.api("GET", `/api/documents/${body.id}`)).status).toBe(404);
  expect((await other.create({ topicId: mine.topicId })).status, "someone else's topic").toBe(404);
  const guest = await guestSession();
  for (const api of [await apiFor(guest), await apiFor()]) {
    expect((await api("POST", "/api/documents", {})).status).toBe(401);
    expect((await api("GET", `/api/documents/${body.id}`)).status).toBe(401);
  }
  expect((await guest.db.storage.from("documents").upload(body.path, new Blob(["x"], { type: "text/plain" }))).error).not.toBeNull();
});

test("wrong files and settings are refused, and only an admin makes a general set", async () => {
  const { create, session } = await hostWithTopic();
  expect(await create({ filename: "Slides.pptx" })).toMatchObject({ status: 400, body: { error: "Save your slides as PDF first.", field: "file" } });
  expect((await create({ filename: "a.pdf", size: 24 * 1024 * 1024 })).status).toBe(400);
  expect((await create({ count: 31 })).body.field).toBe("count");
  expect((await create({ general: true })).status).toBe(403);
  expect((await session.db.from("question_sets").select("id")).data, "nothing was made").toEqual([]);

  const ad = await apiFor(await hostSession("admin@test.dev"));
  const { topic } = (await ad("POST", "/api/topics", { name: unique("Imports"), general: true })).body;
  const made = await ad("POST", "/api/documents", { filename: "a.txt", size: 5, topicId: topic.id, name: "Official", general: true });
  expect(made.status).toBe(201);
  const { data } = await admin.from("documents").select("question_sets(is_general, origin)").eq("id", made.body.id).single();
  expect(data!.question_sets).toEqual({ is_general: true, origin: "ai" });
  await admin.from("documents").delete().eq("id", made.body.id);
  await admin.from("topics").delete().eq("id", topic.id);
});
