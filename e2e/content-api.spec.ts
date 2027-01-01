import { test, expect } from "@playwright/test";
import { admin, apiFor, guestSession, hostSession, unique, type Session } from "./helpers";

type Api = Awaited<ReturnType<typeof apiFor>>;
let a: Session, b: Session;
let hostA: Api, hostB: Api, adminApi: Api;
const generalTopics: string[] = [];

test.beforeAll(async () => {
  let ad: Session;
  [a, b, ad] = await Promise.all([hostSession(), hostSession(), hostSession("admin@test.dev")]);
  [hostA, hostB, adminApi] = await Promise.all([apiFor(a), apiFor(b), apiFor(ad)]);
});
// General topics are visible to everyone on this machine, so don't leave test ones behind.
test.afterAll(async () => {
  if (generalTopics.length) await admin.from("topics").delete().in("id", generalTopics);
});

async function generalTopic(name = unique("General")) {
  const { status, body } = await adminApi("POST", "/api/topics", { name, icon: "flask", general: true });
  expect(status).toBe(201);
  generalTopics.push(body.topic.id);
  return body.topic as { id: string; name: string };
}
async function topicOf(api: Api) {
  return (await api("POST", "/api/topics", { name: unique("Topic") })).body.topic as { id: string; name: string };
}

test("host creates, renames and deletes a private topic", async () => {
  const created = await hostA("POST", "/api/topics", { name: "  Poetry ", icon: "pen" });
  expect(created).toMatchObject({ status: 201, body: { topic: { name: "Poetry", icon: "pen", general: false } } });
  const path = `/api/topics/${created.body.topic.id}`;
  expect(await hostA("POST", "/api/topics", { name: "poetry" })).toMatchObject({ status: 409, body: { error: "You already have a topic called poetry.", field: "name" } });
  expect(await hostA("PATCH", path, { name: "Poems", icon: "book" })).toMatchObject({ status: 200, body: { topic: { name: "Poems", icon: "book" } } });
  expect((await hostA("DELETE", path)).status).toBe(204);
  expect((await hostA("PATCH", path, { name: "Gone" })).status).toBe(404);
});

test("bad input is refused", async () => {
  expect(await hostA("POST", "/api/topics", { name: " " })).toMatchObject({ status: 400, body: { field: "name" } });
  expect((await hostA("POST", "/api/topics", { name: "x".repeat(61) })).status).toBe(400);
  expect((await hostA("POST", "/api/topics", { name: unique("T"), icon: "<svg>" })).status).toBe(400);
  expect((await hostA("POST", "/api/topics", ["nope"])).status).toBe(400);
  expect((await hostA("PATCH", "/api/topics/not-an-id", { name: "x" })).status).toBe(404);
  const t = await topicOf(hostA);
  expect((await hostA("PATCH", `/api/topics/${t.id}`, {})).status).toBe(400);
  expect((await hostA("POST", "/api/sets", { topicId: t.id, name: "x".repeat(101) })).status).toBe(400);
  expect((await hostA("POST", "/api/sets", { name: "No topic" })).status).toBe(404);
});

test("a private topic can't reuse a general name, whatever the case", async () => {
  const general = await generalTopic(unique("50%_Chem"));
  const clash = { status: 409, body: { error: `${general.name} already exists — pick it from the list.`, field: "name" } };
  expect(await hostA("POST", "/api/topics", { name: general.name.toUpperCase() })).toMatchObject(clash);
  expect(await adminApi("POST", "/api/topics", { name: general.name.toLowerCase(), general: true })).toMatchObject(clash);
  const mine = await topicOf(hostA);
  expect(await hostA("PATCH", `/api/topics/${mine.id}`, { name: general.name.toLowerCase() })).toMatchObject(clash);
});

test("only admins manage general topics and sets", async () => {
  const topic = await generalTopic();
  const set = (await adminApi("POST", "/api/sets", { topicId: topic.id, name: "Official", general: true })).body.set;
  expect(set).toMatchObject({ general: true, origin: "manual", topicId: topic.id });

  expect((await hostA("POST", "/api/topics", { name: unique("G"), general: true })).status).toBe(403);
  expect((await hostA("PATCH", `/api/topics/${topic.id}`, { name: "Hacked" })).status).toBe(403);
  expect((await hostA("DELETE", `/api/topics/${topic.id}`)).status).toBe(403);
  expect((await hostA("POST", "/api/sets", { topicId: topic.id, name: "G", general: true })).status).toBe(403);
  expect((await hostA("PATCH", `/api/sets/${set.id}`, { name: "Hacked" })).status).toBe(404);
  expect((await hostA("DELETE", `/api/sets/${set.id}`)).status).toBe(404);

  // Same attempts with the public key, skipping the API.
  expect((await a.db.from("topics").insert({ name: unique("G"), owner_id: null })).error?.code).toBe("42501");
  expect((await a.db.from("topics").update({ name: "Hacked" }).eq("id", topic.id).select()).data).toEqual([]);
  expect((await a.db.from("question_sets").select().eq("id", set.id)).data).toEqual([]);
  expect((await a.db.rpc("delete_general_topic", { p_topic_id: topic.id, p_admin_id: null })).error?.code).toBe("42501");

  expect((await adminApi("PATCH", `/api/topics/${topic.id}`, { icon: "atom" })).body.topic.icon).toBe("atom");
  expect((await adminApi("PATCH", `/api/sets/${set.id}`, { name: "Official 2" })).body.set.name).toBe("Official 2");
  expect((await adminApi("DELETE", `/api/sets/${set.id}`)).status).toBe(204);
});

test("a general set stays under general topics", async () => {
  const [topic, privateTopic] = [await generalTopic(), await topicOf(adminApi)];
  expect((await adminApi("POST", "/api/sets", { topicId: privateTopic.id, name: "G", general: true })).status).toBe(400);
  const { set } = (await adminApi("POST", "/api/sets", { topicId: topic.id, name: "G", general: true })).body;
  expect((await adminApi("PATCH", `/api/sets/${set.id}`, { topicId: privateTopic.id })).status).toBe(400);
  const other = await generalTopic();
  expect((await adminApi("PATCH", `/api/sets/${set.id}`, { topicId: other.id })).body.set.topicId).toBe(other.id);
});

test("a general topic can't be deleted while users have sets in it", async () => {
  const topic = await generalTopic();
  await adminApi("POST", "/api/sets", { topicId: topic.id, name: "Official", general: true });
  const { set } = (await hostA("POST", "/api/sets", { topicId: topic.id, name: "My notes" })).body;
  expect(await adminApi("DELETE", `/api/topics/${topic.id}`)).toMatchObject({ status: 409, body: { error: "Users have sets in this topic" } });
  expect((await hostA("DELETE", `/api/sets/${set.id}`)).status).toBe(204);
  expect((await adminApi("DELETE", `/api/topics/${topic.id}`)).status).toBe(204);
});

test("host creates, renames, moves and deletes a set", async () => {
  const [from, to] = [await topicOf(hostA), await generalTopic()];
  const created = await hostA("POST", "/api/sets", { topicId: from.id, name: " Unit 3 " });
  expect(created).toMatchObject({ status: 201, body: { set: { name: "Unit 3", general: false, origin: "manual", topicId: from.id } } });
  const path = `/api/sets/${created.body.set.id}`;
  expect((await hostA("PATCH", path, { name: "Unit 4", topicId: to.id })).body.set).toMatchObject({ name: "Unit 4", topicId: to.id });
  expect((await hostA("DELETE", path)).status).toBe(204);
  expect((await hostA("DELETE", path)).status).toBe(404);
});

test("host A can't read or change host B's topics and sets", async () => {
  const [theirs, mine] = [await topicOf(hostB), await topicOf(hostA)];
  const { set } = (await hostB("POST", "/api/sets", { topicId: theirs.id, name: "Secret" })).body;
  const mySet = (await hostA("POST", "/api/sets", { topicId: mine.id, name: "Mine" })).body.set;
  for (const api of [hostA, adminApi]) {
    expect((await api("PATCH", `/api/topics/${theirs.id}`, { name: "x" })).status).toBe(404);
    expect((await api("DELETE", `/api/topics/${theirs.id}`)).status).toBe(404);
    expect((await api("PATCH", `/api/sets/${set.id}`, { name: "x" })).status).toBe(404);
    expect((await api("DELETE", `/api/sets/${set.id}`)).status).toBe(404);
    expect((await api("POST", "/api/sets", { topicId: theirs.id, name: "x" })).status).toBe(404);
  }
  expect((await hostA("PATCH", `/api/sets/${mySet.id}`, { topicId: theirs.id })).status).toBe(404);
  expect((await a.db.from("topics").select().eq("id", theirs.id)).data).toEqual([]);
  expect((await b.db.from("question_sets").select("name").eq("id", set.id)).data).toEqual([{ name: "Secret" }]);
});

test("guests and signed-out visitors can't call any route", async () => {
  const topic = await topicOf(hostA);
  const { set } = (await hostA("POST", "/api/sets", { topicId: topic.id, name: "Mine" })).body;
  for (const api of [await apiFor(await guestSession()), await apiFor()]) {
    for (const [path, id, data] of [["topics", topic.id, { name: "x" }], ["sets", set.id, { name: "x", topicId: topic.id }]] as const) {
      expect((await api("POST", `/api/${path}`, data)).status).toBe(401);
      expect((await api("PATCH", `/api/${path}/${id}`, data)).status).toBe(401);
      expect((await api("DELETE", `/api/${path}/${id}`)).status).toBe(401);
    }
  }
});
