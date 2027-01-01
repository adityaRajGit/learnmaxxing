import type { RealtimeChannel } from "@supabase/supabase-js";
import { callApi } from "@/lib/api/client";
import { createClient } from "@/lib/supabase/client";
import { pickClock, readClock, type Clock } from "./clock";
import { isValidGameCode } from "./code";
import { gameChannel, type GameMessages } from "./messages";
import type { PlayerState } from "./state";

export type GameView = {
  state: PlayerState | null;
  clock: Clock | null;
  /** Ids of the players who are online, or null while realtime is down. */
  online: string[] | null;
  nextCode: string | null;
  error: string | null;
};

export const EMPTY_VIEW: GameView = { state: null, clock: null, online: null, nextCode: null, error: null };

const POLL_MS = 2000;
const MIN_GAP_MS = 250;
const FETCH_TIMEOUT_MS = 5000;

// Joining a channel again while it is still being left would return the old, closing one.
let leaving: Promise<unknown> = Promise.resolve();

/** Keeps a game up to date in this browser. Returns a function that stops it. */
export function followGame(code: string, playerId: string, onChange: (view: GameView) => void): () => void {
  const supabase = createClient();
  let view = EMPTY_VIEW;
  let channel: RealtimeChannel | null = null;
  let stopped = false;
  let connected = false;
  let fetching = false;
  let again = false;
  let lastFetch = -Infinity;
  let timer: ReturnType<typeof setTimeout> | undefined;

  function update(change: Partial<GameView>) {
    if (stopped) return;
    view = { ...view, ...change };
    onChange(view);
  }

  /** Returns whether to try again soon. */
  async function fetchOnce(): Promise<boolean> {
    const sent = Date.now();
    const res = await callApi<PlayerState>("GET", `/api/games/${code}/state`, undefined, AbortSignal.timeout(FETCH_TIMEOUT_MS));
    if (res.error !== undefined) {
      update({ error: res.error });
      return ![401, 403, 404].includes(res.status ?? 0);
    }
    update({ state: res.data, clock: pickClock(view.clock, readClock(res.data.server_now, sent, Date.now())), error: null });
    return !connected;
  }

  // One at a time, so an older answer can never replace a newer one.
  async function refresh() {
    again = true;
    if (fetching) return;
    fetching = true;
    clearTimeout(timer);
    let retry = false;
    while (again && !stopped) {
      const wait = lastFetch + MIN_GAP_MS - performance.now();
      if (wait > 0) await new Promise((r) => setTimeout(r, wait));
      again = false;
      lastFetch = performance.now();
      retry = await fetchOnce();
    }
    fetching = false;
    if (retry && !stopped) timer = setTimeout(refresh, POLL_MS);
  }

  function onAnswered({ question_index, player_id }: GameMessages["answered"]) {
    const { state } = view;
    if (fetching) again = true; // that fetch may have started before this answer
    if (!state || state.status !== "question" || state.current_index !== question_index) return void refresh();
    const answered = state.answered ?? [];
    if (answered.includes(player_id) || !state.players.some((p) => p.id === player_id)) return;
    update({ state: { ...state, answered: [...answered, player_id] } });
  }

  function subscribe() {
    if (stopped) return;
    const joined = supabase.channel(gameChannel(code), { config: { presence: { key: playerId } } });
    channel = joined;
    joined
      .on("broadcast", { event: "state" }, () => void refresh())
      // Anyone can send these, so the payload may be anything.
      .on("broadcast", { event: "answered" }, ({ payload }) => onAnswered(payload ?? {}))
      .on("broadcast", { event: "next_game" }, ({ payload }) => {
        if (typeof payload?.code === "string" && isValidGameCode(payload.code)) update({ nextCode: payload.code });
      })
      .on("presence", { event: "sync" }, () => {
        if (connected) update({ online: Object.keys(joined.presenceState()) });
      })
      .subscribe((status) => {
        if (stopped) return;
        const was = connected;
        connected = status === "SUBSCRIBED";
        if (connected) void joined.track({ player_id: playerId });
        else update({ online: null });
        if (connected || was) void refresh();
      });
  }

  const onVisible = () => { if (document.visibilityState === "visible") void refresh(); };
  document.addEventListener("visibilitychange", onVisible);
  void refresh();
  void leaving.then(subscribe);

  return () => {
    stopped = true;
    clearTimeout(timer);
    document.removeEventListener("visibilitychange", onVisible);
    if (channel) leaving = supabase.removeChannel(channel).catch(() => {});
  };
}
