import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { followGame, type Follower, type GameView } from "./follow";

type Handler = (message: { payload?: unknown }) => void;
const mocks = vi.hoisted(() => ({ callApi: vi.fn(), createClient: vi.fn() }));
vi.mock("@/lib/api/client", () => ({ callApi: mocks.callApi }));
vi.mock("@/lib/supabase/client", () => ({ createClient: mocks.createClient }));

let handlers: Record<string, Handler>;
let status: (status: string) => void;
let view: GameView;
let game: Follower;
const channel = {
  on(_type: string, { event }: { event: string }, handler: Handler) { handlers[event] = handler; return channel; },
  subscribe(callback: typeof status) { status = callback; return channel; },
  track: vi.fn(async () => "ok"),
  presenceState: () => ({ p1: [], p2: [] }),
};
const removeChannel = vi.fn(async () => "ok");

const question = { server_now: new Date().toISOString(), status: "question", current_index: 2, players: [{ id: "p1" }, { id: "p2" }], answered: [] };
const fetches = () => mocks.callApi.mock.calls.length;
const wait = (ms: number) => vi.advanceTimersByTimeAsync(ms);

beforeEach(async () => {
  vi.useFakeTimers();
  handlers = {};
  mocks.callApi.mockReset().mockResolvedValue({ data: question });
  mocks.createClient.mockReturnValue({ channel: () => channel, removeChannel });
  game = followGame("K7Q2PX", "p1", (v) => { view = v; });
  await wait(0);
});
afterEach(() => { game.stop(); vi.useRealTimers(); });

async function connect() {
  status("SUBSCRIBED");
  await wait(300);
  mocks.callApi.mockClear();
}

test("fetches on load, then every 2 seconds until realtime connects, and again when it drops", async () => {
  expect(fetches()).toBe(1);
  await wait(6100);
  expect(fetches()).toBe(4);
  await connect();
  await wait(10_000);
  expect(fetches()).toBe(0);

  handlers.sync({});
  expect(view.online).toEqual(["p1", "p2"]);
  status("CHANNEL_ERROR");
  expect(view.online).toBeNull();
  await wait(4100);
  expect(fetches()).toBe(3);
});

test("a flood of messages runs one fetch at a time, 250 ms apart", async () => {
  await connect();
  for (let i = 0; i < 100; i++) { handlers.state({}); await wait(10); }
  await wait(1000);
  expect(fetches()).toBeGreaterThan(1);
  expect(fetches()).toBeLessThanOrEqual(6);
});

test("a message during a fetch causes another one after it", async () => {
  await connect();
  let finish: (result: unknown) => void = () => {};
  mocks.callApi.mockReturnValueOnce(new Promise((r) => { finish = r; }));
  await wait(300);
  handlers.state({});
  await wait(0);
  handlers.state({});
  await wait(1000);
  expect(fetches()).toBe(1);
  finish({ data: question });
  await wait(300);
  expect(fetches()).toBe(2);
});

test("'answered' marks a known player without a fetch and ignores nonsense", async () => {
  await connect();
  handlers.answered({ payload: { question_index: 2, player_id: "p2" } });
  handlers.answered({ payload: { question_index: 2, player_id: "p2" } });
  handlers.answered({ payload: { question_index: 2, player_id: "stranger" } });
  expect(view.state?.answered).toEqual(["p2"]);
  expect(fetches()).toBe(0);
  handlers.answered({});
  handlers.next_game({ payload: { code: "<script>" } });
  handlers.next_game({});
  expect(view.nextCode).toBeNull();
  handlers.next_game({ payload: { code: "K7Q2PX" } });
  expect(view.nextCode).toBe("K7Q2PX");
});

test("a failed fetch keeps the last state and retries, except when a retry can't help", async () => {
  await connect();
  mocks.callApi.mockResolvedValueOnce({ error: "Offline" });
  handlers.state({});
  await wait(300);
  expect(view).toMatchObject({ error: "Offline", state: { status: "question" } });
  await wait(2100);
  expect(fetches()).toBe(2);
  expect(view.error).toBeNull();

  status("CLOSED");
  await wait(300);
  mocks.callApi.mockClear().mockResolvedValue({ error: "Join this game first.", status: 403 });
  await wait(10_000);
  expect(fetches()).toBe(1);
  expect(view.gone).toBe(true);
});

test("refresh resolves once a fetch that started after the call has arrived", async () => {
  await connect();
  let finish: (result: unknown) => void = () => {};
  mocks.callApi.mockReturnValueOnce(new Promise((r) => { finish = r; })).mockResolvedValueOnce({ data: { ...question, current_index: 3 } });
  await wait(300);
  void game.refresh();
  await wait(0);
  let index: number | null | undefined;
  void game.refresh().then(() => { index = view.state?.current_index; });
  finish({ data: question });
  await wait(300);
  expect(index).toBe(3);
});

test("fetches when the tab becomes visible, and nothing after it stops", async () => {
  await connect();
  await wait(300);
  document.dispatchEvent(new Event("visibilitychange"));
  await wait(0);
  expect(fetches()).toBe(1);
  game.stop();
  document.dispatchEvent(new Event("visibilitychange"));
  status("CHANNEL_ERROR");
  await wait(5000);
  expect(fetches()).toBe(1);
  expect(removeChannel).toHaveBeenCalled();
});

test("asks to advance after the deadline and grace, then every 2 seconds until the phase changes", async () => {
  await connect();
  const advances = () => mocks.callApi.mock.calls.filter(([method]) => method === "POST");
  const timed = (index: number, ms: number) => {
    const phase_deadline = new Date(Date.now() + ms).toISOString();
    mocks.callApi.mockImplementation(async (method) => ({
      data: method === "POST" ? { advanced: false } : { ...question, server_now: new Date().toISOString(), current_index: index, phase_deadline },
    }));
  };
  timed(2, 3000);
  void game.refresh();
  await wait(3500);
  expect(advances()).toHaveLength(0);
  await wait(200);
  expect(advances()).toEqual([["POST", "/api/games/K7Q2PX/advance", { status: "question", index: 2 }, expect.anything()]]);
  status("CHANNEL_ERROR"); // polling must not push the retry back
  await wait(4100);
  expect(advances()).toHaveLength(3);
  timed(3, 60_000);
  await wait(10_000);
  expect(advances().length).toBeLessThanOrEqual(4);
  const before = advances().length;
  await wait(20_000);
  expect(advances()).toHaveLength(before);
});
