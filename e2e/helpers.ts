import { createServerClient } from "@supabase/ssr";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { request, type Browser, type BrowserContextOptions, type Page } from "@playwright/test";

process.loadEnvFile(".env.local");

export const admin = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!,
  { auth: { persistSession: false, autoRefreshToken: false } },
);

export function newEmail(): string {
  return `e2e+${Math.random().toString(36).slice(2, 10)}@test.dev`;
}

export async function getOtp(email: string): Promise<{ otp: string; hashedToken: string }> {
  await admin.auth.admin.createUser({ email, email_confirm: true }); // "already registered" ignored
  const { data, error } = await admin.auth.admin.generateLink({ type: "magiclink", email });
  if (error) throw error;
  return { otp: data.properties.email_otp, hashedToken: data.properties.hashed_token };
}

const MAILPIT = "http://127.0.0.1:54324/api/v1";

// Newest real email sent to `email`: its confirm link and 6-digit code.
export async function getEmail(email: string): Promise<{ link: string; code: string }> {
  for (let i = 0; i < 50; i++) {
    const q = encodeURIComponent(`to:"${email}"`);
    const { messages } = await (await fetch(`${MAILPIT}/search?query=${q}&limit=1`)).json();
    if (messages?.length) {
      const msg = await (await fetch(`${MAILPIT}/message/${messages[0].ID}`)).json();
      const link = /https?:\/\/\S+\/auth\/confirm\?\S+/.exec(msg.Text)?.[0];
      const code = /\b(\d{6})\b/.exec(msg.Text.split("code")[1] ?? "")?.[1];
      if (link && code) return { link, code };
    }
    await new Promise((r) => setTimeout(r, 200));
  }
  throw new Error(`No email for ${email}`);
}

export async function signIn(page: Page, email: string = newEmail()): Promise<string> {
  await page.goto("/login");
  await page.getByLabel("Email").fill(email);
  await page.getByRole("button", { name: "Send sign-in email" }).click();
  await page.getByLabel("6-digit code").waitFor();
  await page.getByLabel("6-digit code").fill((await getEmail(email)).code);
  await page.getByRole("button", { name: "Sign in" }).click();
  await page.waitForURL(/\/dashboard$/);
  return email;
}

export type Session = { cookies: { name: string; value: string; domain: string; path: string }[]; db: SupabaseClient };

// A signed-in session without the login screens: cookies for the app, `db` for direct anon-key queries.
async function newSession(start: (db: SupabaseClient) => Promise<{ error: unknown }>): Promise<Session> {
  const jar = new Map<string, string>();
  const db = createServerClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
    cookies: {
      getAll: () => [...jar].map(([name, value]) => ({ name, value })),
      setAll: (list) => list.forEach(({ name, value }) => jar.set(name, value)),
    },
  });
  const { error } = await start(db);
  if (error) throw error;
  return { db, cookies: [...jar].map(([name, value]) => ({ name, value, domain: "localhost", path: "/" })) };
}

export async function hostSession(email = newEmail()): Promise<Session> {
  // Tests running in parallel share the admin account, and each new link cancels the previous one.
  for (let attempt = 1; ; attempt++) {
    const { hashedToken } = await getOtp(email);
    try {
      return await newSession((db) => db.auth.verifyOtp({ type: "magiclink", token_hash: hashedToken }));
    } catch (e) {
      if (attempt === 5) throw e;
    }
  }
}

export const guestSession = () => newSession((db) => db.auth.signInAnonymously());

/** JSON calls to the app as that session (or signed out). */
export async function apiFor(session?: Session) {
  const cookies = (session?.cookies ?? []).map((c) => ({ ...c, expires: -1, httpOnly: false, secure: false, sameSite: "Lax" as const }));
  const ctx = await request.newContext({ baseURL: "http://localhost:3000", storageState: { cookies, origins: [] } });
  return async (method: string, path: string, data?: unknown) => {
    const res = await ctx.fetch(path, { method, data });
    const text = await res.text();
    return { status: res.status(), body: text ? JSON.parse(text) : null };
  };
}

export const unique = (name: string) => `${name} ${Math.random().toString(36).slice(2, 8)}`;

/** A lobby on a topic with one question, made by a new host. */
export async function newGame() {
  const session = await hostSession();
  const api = await apiFor(session);
  const { topic } = (await api("POST", "/api/topics", { name: "Optics" })).body;
  const { set } = (await api("POST", "/api/sets", { topicId: topic.id, name: "Lenses" })).body;
  await api("POST", `/api/sets/${set.id}/questions`, { text: "Q?", options: ["a", "b", "c", "d"], correctIndex: 0 });
  const { code } = (await api("POST", "/api/games", { topicId: topic.id })).body as { code: string };
  const { data } = await admin.from("games").select("id").eq("code", code).single();
  return { code, id: data!.id as string, host: api, hostSession: session, join: `/api/games/${code}/join` };
}

/** A player's row in the list on the game screen. */
export const playerRow = (page: Page, name: string | RegExp) =>
  page.getByRole("list", { name: "Players" }).getByRole("listitem").filter({ hasText: name });

export const CORRECT = 2;

/** A game with these players and 3 questions, whose phase the test controls. Options are long enough to be realistic. */
export async function gameWith(...names: string[]) {
  const game = await newGame();
  const players = await Promise.all(names.map(async (nickname, i) => {
    const session = await hostSession();
    const api = await apiFor(session);
    const res = await api("POST", game.join, { nickname, avatar: `${i % 8}-${i % 8}-${i % 8}` });
    return { nickname, session, api, id: res.body.player.id as string };
  }));
  const { error } = await admin.from("game_questions").insert([0, 1, 2].map((index) => ({
    game_id: game.id, index, text: `Which gas is produced at the anode in experiment ${index + 1}?`, options: ["Hydrogen", "Chlorine", "Oxygen", "Nitrogen"],
    correct_index: CORRECT, explanation: "Oxidation occurs at the anode, releasing oxygen.",
  })));
  if (error) throw error;
  /** Changes the game and tells the browsers. */
  async function set(row: object) {
    const res = await admin.from("games").update({ question_count: 3, last_activity_at: new Date().toISOString(), ...row }).eq("id", game.id);
    if (res.error) throw res.error;
    await admin.channel(`game:${game.code}`).httpSend("state", {});
  }
  const question = (index: number, secondsLeft = 60) => set({
    status: "question", current_index: index, time_per_question_sec: 60,
    phase_started_at: new Date(Date.now() - (60 - secondsLeft) * 1000).toISOString(), phase_deadline: new Date(Date.now() + secondsLeft * 1000).toISOString(),
  });
  return { ...game, players, set, question };
}

/** A new browser window on the game as that player. */
export async function openGame(browser: Browser, session: Session, code: string, options: BrowserContextOptions = {}): Promise<Page> {
  const context = await browser.newContext(options);
  await context.addCookies(session.cookies);
  const page = await context.newPage();
  await page.goto(`/play/${code}`);
  return page;
}
