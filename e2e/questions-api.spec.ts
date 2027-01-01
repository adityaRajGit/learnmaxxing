import { test, expect } from "@playwright/test";
import { admin, apiFor, guestSession, hostSession, unique, type Session } from "./helpers";

type Api = Awaited<ReturnType<typeof apiFor>>;
type Q = { id: string; text: string; status: string };
let a: Session;
let hostA: Api, hostB: Api, adminApi: Api;
const generalTopics: string[] = [];
const question = (text = "Capital of France?") => ({ text, options: ["Paris", "Rome", "Berlin", "Madrid"], correctIndex: 0 });

test.beforeAll(async () => {
  let b: Session, ad: Session;
  [a, b, ad] = await Promise.all([hostSession(), hostSession(), hostSession("admin@test.dev")]);
  [hostA, hostB, adminApi] = await Promise.all([apiFor(a), apiFor(b), apiFor(ad)]);
});
test.afterAll(async () => { await admin.from("topics").delete().in("id", generalTopics); });

async function newSet(api: Api, general = false): Promise<string> {
  const { topic } = (await api("POST", "/api/topics", { name: unique("Topic"), general })).body;
  if (general) generalTopics.push(topic.id);
  return (await api("POST", "/api/sets", { topicId: topic.id, name: "Set", general })).body.set.id;
}
const list = async (api: Api, set: string) => (await api("GET", `/api/sets/${set}/questions`)).body.questions as Q[];
const texts = async (api: Api, set: string) => (await list(api, set)).map((q) => q.text);

test("owner adds, edits, reorders and deletes questions", async () => {
  const set = await newSet(hostA);
  const added = await hostA("POST", `/api/sets/${set}/questions`, { ...question(" Q1 "), explanation: " Because. " });
  expect(added).toMatchObject({ status: 201, body: { question: { text: "Q1", status: "published", correctIndex: 0, explanation: "Because." } } });
  for (const t of ["Q2", "Q3"]) await hostA("POST", `/api/sets/${set}/questions`, question(t));
  expect(await texts(hostA, set)).toEqual(["Q1", "Q2", "Q3"]);

  const ids = (await list(hostA, set)).map((q) => q.id);
  expect((await hostA("POST", `/api/sets/${set}/questions/order`, { ids: [ids[2], ids[0], ids[1]] })).status).toBe(204);
  expect(await texts(hostA, set)).toEqual(["Q3", "Q1", "Q2"]);
  expect((await hostA("POST", `/api/sets/${set}/questions/order`, { ids: ids.slice(0, 2) })).status).toBe(409);

  expect((await hostA("PATCH", `/api/questions/${ids[0]}`, question("Q1 fixed"))).body.question.explanation).toBeNull();
  expect((await hostA("DELETE", `/api/questions/${ids[1]}`)).status).toBe(204);
  expect((await hostA("DELETE", `/api/questions/${ids[1]}`)).status).toBe(404);
  expect(await texts(hostA, set)).toEqual(["Q3", "Q1 fixed"]);
  await hostA("POST", `/api/sets/${set}/questions`, question("Q4"));
  expect(await texts(hostA, set)).toEqual(["Q3", "Q1 fixed", "Q4"]);
});

test("publish one, selected or all drafts; editing keeps the status", async () => {
  const set = await newSet(hostA);
  for (const t of ["Q1", "Q2", "Q3", "Q4"]) await hostA("POST", `/api/sets/${set}/questions`, question(t));
  const ids = (await list(hostA, set)).map((q) => q.id);
  const status = (body: object) => hostA("POST", `/api/sets/${set}/questions/status`, body);
  const drafts = async () => (await list(hostA, set)).filter((q) => q.status === "draft").map((q) => q.text);

  expect((await status({ ids: [ids[0]], status: "draft" })).body).toEqual({ updated: 1 });
  expect((await hostA("PATCH", `/api/questions/${ids[0]}`, question("Q1 edited"))).body.question.status).toBe("draft");
  expect((await status({ ids: "all", status: "draft" })).body).toEqual({ updated: 3 });
  expect((await status({ ids: [ids[0], ids[1]], status: "published" })).body).toEqual({ updated: 2 });
  expect(await drafts()).toEqual(["Q3", "Q4"]);
  expect((await status({ ids: "all", status: "published" })).body).toEqual({ updated: 2 });
  expect(await drafts()).toEqual([]);
  expect((await status({ ids: "all", status: "deleted" })).status).toBe(400);
  expect((await status({ status: "published" })).status).toBe(400);
});

const invalid = [
  ["three options", { options: ["a", "b", "c"] }, "options"],
  ["duplicate options", { options: ["Paris", "paris ", "Rome", "Oslo"] }, "options.1"],
  ["correct index 4", { correctIndex: 4 }, "correctIndex"],
] as const;
for (const [name, change, field] of invalid) {
  test(`${name}: refused by the API and the database`, async () => {
    const set = await newSet(hostA);
    expect(await hostA("POST", `/api/sets/${set}/questions`, { ...question(), ...change })).toMatchObject({ status: 400, body: { field } });
    const { body } = await hostA("POST", `/api/sets/${set}/questions`, question());
    expect((await hostA("PATCH", `/api/questions/${body.question.id}`, { ...question(), ...change })).status).toBe(400);
    const bad = { ...question(), ...change };
    const { error } = await a.db.from("questions").insert({ set_id: set, position: 9, text: bad.text, options: bad.options, correct_index: bad.correctIndex });
    expect(error?.code).toBe("23514");
  });
}

test("only admins reach a general set's questions", async () => {
  const set = await newSet(adminApi, true);
  const { question: q } = (await adminApi("POST", `/api/sets/${set}/questions`, question())).body;
  expect((await adminApi("PATCH", `/api/questions/${q.id}`, question("Edited"))).body.question.text).toBe("Edited");
  expect(await texts(adminApi, set)).toEqual(["Edited"]);
  await expectNoAccess(hostA, set, q.id, 404);
  expect((await a.db.from("questions").select().eq("set_id", set)).data).toEqual([]);
  expect((await adminApi("DELETE", `/api/questions/${q.id}`)).status).toBe(204);
});

test("another host, an admin, a guest and a visitor can't touch a private set's questions", async () => {
  const set = await newSet(hostB);
  const { question: q } = (await hostB("POST", `/api/sets/${set}/questions`, question())).body;
  await expectNoAccess(hostA, set, q.id, 404);
  await expectNoAccess(adminApi, set, q.id, 404);
  await expectNoAccess(await apiFor(await guestSession()), set, q.id, 401);
  await expectNoAccess(await apiFor(), set, q.id, 401);
  expect(await texts(hostB, set)).toEqual([q.text]);
});

async function expectNoAccess(api: Api, set: string, id: string, status: number) {
  const calls = [
    api("GET", `/api/sets/${set}/questions`),
    api("POST", `/api/sets/${set}/questions`, question()),
    api("POST", `/api/sets/${set}/questions/order`, { ids: [id] }),
    api("POST", `/api/sets/${set}/questions/status`, { ids: "all", status: "draft" }),
    api("PATCH", `/api/questions/${id}`, question("Hacked")),
    api("DELETE", `/api/questions/${id}`),
  ];
  expect((await Promise.all(calls)).map((r) => r.status)).toEqual(calls.map(() => status));
}
