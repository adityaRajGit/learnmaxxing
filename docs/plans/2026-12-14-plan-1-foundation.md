# Plan 1 — Foundation Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A running Next.js + Supabase app with the full database schema and security rules, host sign-in (magic link + 6-digit code), sign-out, the playful theme, and build-your-own avatars saved to the user's profile.

**Architecture:** Next.js App Router (TypeScript) uses Supabase through `@supabase/ssr` cookie sessions. The Postgres schema and Row Level Security live in versioned migrations under `supabase/` and are tested with pgTAP against the local Supabase stack (Docker). The theme is a set of Tailwind tokens. Avatars are pure SVG composed from a 3-part code.

**Tech Stack:** Next.js (latest, App Router), React, TypeScript (strict), Tailwind CSS v4, `@supabase/supabase-js`, `@supabase/ssr`, Supabase CLI (npm devDependency) + Docker, pgTAP, Vitest + React Testing Library + jsdom, Playwright, `@phosphor-icons/react`, `next/font` (Nunito).

**Spec:** `docs/specs/00-overview.md`, `docs/specs/01-data-model-and-security.md`, `docs/specs/05-ui-style-and-avatars.md`. Owner-side setup: `docs/plans/00-prerequisites.md`.

**Out of scope (later plans):** topics/sets UI and the topic icon list (Plan 2); games API, join flow, guest sign-in UI, realtime (Plan 3); Storage bucket and AI (Plan 4); CAPTCHA widget and SMTP (pre-launch).

## Global Constraints

- Node ≥ 20 (machine: 22.12), npm only. TypeScript `"strict": true`.
- `SUPABASE_SERVICE_ROLE_KEY`, `ANTHROPIC_API_KEY`, and `ADMIN_EMAILS` are server-only and never prefixed `NEXT_PUBLIC_`. Every file that imports the service-role client starts with `import "server-only";`.
- **Host** = signed in **and** JWT/user `is_anonymous` is false. **Admin** = host whose lowercased, trimmed email is in `ADMIN_EMAILS` (comma-separated).
- **Palette** (spec 05, contrast-corrected in Task 1): background gradient `#3a1f7a → #1d1147`; accent `#ffd23f` (text `#1d1147`); answer A `#d42a46`, B `#0f7f74`, C `#f59e0b` (text `#1d1147`), D `#6a45f5`; ink `#1d1147`; white `#ffffff`. *Deviation from spec 05:* coral `#ff5d73` (2.97:1), teal `#12b5a5` (2.57:1) and violet `#7c5cff` (4.35:1) fail WCAG AA with white text. They are darkened here, as spec 05 says the builder verifies AA.
- **Avatar code:** regex `^[0-7]-[0-7]-[0-7]$` = colour-face-hat; hat `0` = none; 512 combinations; original SVG only.
- **Game code:** 6 characters from `ABCDEFGHJKMNPQRSTUVWXYZ23456789`.
- **Field limits:** topic name 1–60; set name 1–100; question text 1–500; exactly 4 options of 1–200 chars each, unique case-insensitively after trimming; explanation ≤ 1000; nickname 1–20 after trimming; time per question 5–120 s.
- Font **Nunito** (400, 700, 800, 900). Icons: **Phosphor only**, weight `"fill"`.
- Original look: don't mimic any existing quiz app's branding.
- `prefers-reduced-motion: reduce` disables all animations and transitions.
- Exact user-facing copy from the specs is quoted in the tasks. Use it verbatim.

## Review Focus

1. **A magic link opened in a different browser or device** (e.g. a phone mail app) still signs in. It uses the `token_hash` flow, which needs no PKCE verifier. → Task 5 test `magic link works in a fresh browser context`.
2. **A wrong or expired 6-digit code** shows "That code is wrong or expired. Request a new one." and keeps the form, with no crash. → Task 5 test `wrong code shows the error`.
3. **An anonymous (guest) session reaching a host page** is redirected to `/login`; email casing or whitespace in `ADMIN_EMAILS` or the user's email doesn't break the admin check. → Task 4 tests `requireHost redirects anonymous users` and `isAdminEmail ignores case and spaces`.
4. **Missing or garbage `user_metadata.avatar`** (`"zzz"`, `"7-7-9"`, a number) falls back to a valid random code; the dashboard never crashes. → Task 7 test `readProfile falls back on invalid avatar`.
5. **A game code typed with lowercase letters, spaces, or dashes** (`"k7q 2px"`) is normalised to `"K7Q2PX"`. Ambiguous characters (O, I, L, 0, 1) give "That's not a valid game code." → Task 8 tests in `lib/game/code.test.ts`.

## File Structure

```
app/
  layout.tsx                 fonts, theme body, footer (Privacy link)
  globals.css                Tailwind v4 @theme tokens, gradient, reduced motion
  page.tsx                   landing: JoinCodeForm + "Sign in to host"
  privacy/page.tsx           static privacy notice
  login/page.tsx             server wrapper
  login/LoginForm.tsx        client: email → code
  auth/confirm/route.ts      GET: token_hash magic-link verification
  auth/signout/route.ts      POST: sign out
  dashboard/page.tsx         host-only shell
  profile/page.tsx           host-only wrapper
  profile/ProfileForm.tsx    client: AvatarPicker + nickname + Save
components/
  JoinCodeForm.tsx
  avatar/Avatar.tsx, avatar/parts.tsx, avatar/AvatarPicker.tsx
lib/
  theme/palette.ts, theme/contrast.ts
  supabase/client.ts, supabase/server.ts, supabase/admin.ts
  auth/roles.ts
  avatar/code.ts, avatar/profile.ts
  game/code.ts
proxy.ts                     session refresh (named middleware.ts if Next < 16)
supabase/
  config.toml
  migrations/20261214000001_schema.sql
  migrations/20261214000002_rls.sql
  templates/magic_link.html, templates/confirmation.html
  tests/schema.test.sql, tests/rls.test.sql
e2e/helpers.ts, e2e/auth.spec.ts, e2e/avatar.spec.ts, e2e/pages.spec.ts
vitest.config.ts, vitest.setup.ts, playwright.config.ts, .env.example
```

Unit tests sit next to their source as `*.test.ts(x)`.

**Scripts (`package.json`):** `test` = `vitest run`; `test:db` = `supabase test db`; `test:e2e` = `playwright test`; `db:start` = `supabase start`; `db:reset` = `supabase db reset`.

---

### Task 1: Project scaffold, theme tokens, contrast-checked palette

**Files:**
- Create: the Next.js app (via `create-next-app`), `lib/theme/palette.ts`, `lib/theme/contrast.ts`, `vitest.config.ts`, `vitest.setup.ts`
- Modify: `app/globals.css`, `app/layout.tsx`, `.gitignore`, `package.json`
- Test: `lib/theme/contrast.test.ts`

**Interfaces:**
- Produces: `contrastRatio(fg: string, bg: string): number`; `PALETTE` (keys `bgTop, bgBottom, accent, ink, white, answerA, answerB, answerC, answerD`); `TEXT_PAIRS: ReadonlyArray<readonly [fg: string, bg: string]>`; Tailwind colour tokens `bg-top, bg-bottom, accent, ink, answer-a, answer-b, answer-c, answer-d` and font token `font-display`.

- [ ] **Step 1: Initialise git and scaffold**

Run, in `D:\Projects\learnmaxxing`:
```bash
git init
npx create-next-app@latest . --ts --tailwind --eslint --app --no-src-dir --import-alias "@/*" --use-npm --yes
```
If it refuses because the folder isn't empty, scaffold into `../lm-tmp` and move everything except `.git` in. Then:
```bash
npm i @supabase/supabase-js @supabase/ssr @phosphor-icons/react server-only
npm i -D supabase vitest @vitejs/plugin-react jsdom @testing-library/react @testing-library/jest-dom @testing-library/user-event @playwright/test
npx playwright install chromium
```
Add to `.gitignore`: `.superpowers/`, `.env*.local`, `supabase/.temp/`. Add the scripts listed above to `package.json`. `vitest.config.ts`: jsdom environment, `@vitejs/plugin-react`, the `@/*` alias, `setupFiles: ["./vitest.setup.ts"]` (imports `@testing-library/jest-dom/vitest`), `exclude: ["e2e/**", "node_modules/**"]`.

- [ ] **Step 2: Write the failing test** `lib/theme/contrast.test.ts`

```ts
import { contrastRatio } from "./contrast";
import { TEXT_PAIRS } from "./palette";

test("white on black is 21:1", () => {
  expect(contrastRatio("#ffffff", "#000000")).toBeCloseTo(21, 1);
});
test("a colour on itself is 1:1", () => {
  expect(contrastRatio("#3a1f7a", "#3a1f7a")).toBeCloseTo(1, 5);
});
test("spec 05 originals fail, so the correction is needed", () => {
  expect(contrastRatio("#ffffff", "#12b5a5")).toBeLessThan(3);
  expect(contrastRatio("#ffffff", "#ff5d73")).toBeLessThan(3);
});
test.each(TEXT_PAIRS)("%s on %s passes WCAG AA (>= 4.5)", (fg, bg) => {
  expect(contrastRatio(fg, bg)).toBeGreaterThanOrEqual(4.5);
});
```

- [ ] **Step 3: Run it and confirm it fails**

Run: `npm test -- lib/theme`
Expected: FAIL (cannot resolve `./contrast` / `./palette`).

- [ ] **Step 4: Implement `contrastRatio(fg: string, bg: string): number`** in `lib/theme/contrast.ts` (WCAG 2.x relative luminance of `#rrggbb`), and `PALETTE` + `TEXT_PAIRS` in `lib/theme/palette.ts`

`TEXT_PAIRS` = white on `answerA`, `answerB`, `answerD`, `bgTop`, `bgBottom`; ink on `answerC`, `accent`, `white`. Values from Global Constraints.

- [ ] **Step 5: Run the tests and confirm they pass**

Run: `npm test -- lib/theme`
Expected: PASS (11 tests).

- [ ] **Step 6: Theme wiring**

`app/globals.css`: Tailwind v4 `@theme` with the 8 colour tokens from `PALETTE` (same hex values) and `--font-display: var(--font-nunito)`. `body` gets the `bgTop → bgBottom` gradient (160deg), white text, and `min-height: 100dvh`. Add a `@media (prefers-reduced-motion: reduce)` rule that sets `animation: none !important; transition: none !important;` on `*, *::before, *::after`. `app/layout.tsx`: load Nunito via `next/font/google` (weights 400/700/800/900, `variable: "--font-nunito"`) on `<html>`; `<title>` "Learnmaxxing".

- [ ] **Step 7: Verify the build**

Run: `npm run build`
Expected: build succeeds with no type errors.

- [ ] **Step 8: Commit**

```bash
git add -A
git commit -m "chore: scaffold Next.js app with contrast-checked theme"
```

---

### Task 2: Local Supabase and the database schema

**Files:**
- Create: `supabase/config.toml` (via `npx supabase init`), `supabase/migrations/20261214000001_schema.sql`
- Test: `supabase/tests/schema.test.sql`

**Interfaces:**
- Consumes: spec 01 § Tables (all 8 tables, every column, uniqueness, and on-delete rule as written there).
- Produces: tables `topics, question_sets, questions, documents, games, game_questions, game_players, answers`; SQL function `public.question_options_valid(opts text[]) returns boolean`; trigger error messages `topic_name_taken_by_general`, `general_set_needs_general_topic`.

- [ ] **Step 1: Initialise Supabase**

Run: `npx supabase init`. In `supabase/config.toml` under `[auth]`: `site_url = "http://localhost:3000"`, `additional_redirect_urls = ["http://localhost:3000/auth/confirm"]`, `enable_anonymous_sign_ins = true`. Under `[auth.email]`: `otp_length = 6`. Under `[auth.rate_limit]` (local only, so the e2e suite isn't throttled): `email_sent = 1000`, `sign_in_sign_ups = 1000`, `token_verifications = 1000`. Hosted projects keep Supabase's defaults. Start Docker Desktop, then run `npm run db:start`. Expected: it prints API URL, keys, and a Studio URL.

- [ ] **Step 2: Write the failing test** `supabase/tests/schema.test.sql`

Fixed UUIDs (hex only): user `…0a1`, general topic `…101`, private topic `…102` (owner `…0a1`), private set `…201`, game `…301`.
```sql
begin;
select plan(11);
insert into auth.users (id, email) values ('00000000-0000-0000-0000-0000000000a1', 'a@test.dev');
insert into public.topics (id, name, owner_id) values
  ('00000000-0000-0000-0000-000000000101', 'Chemistry', null),
  ('00000000-0000-0000-0000-000000000102', 'Drawing', '00000000-0000-0000-0000-0000000000a1');
insert into public.question_sets (id, topic_id, owner_id, name, is_general, origin) values
  ('00000000-0000-0000-0000-000000000201', '00000000-0000-0000-0000-000000000102', '00000000-0000-0000-0000-0000000000a1', 'Mine', false, 'manual');

select throws_ok($$insert into public.topics (name, owner_id) values (' chemistry', '00000000-0000-0000-0000-0000000000a1')$$,
  'P0001', 'topic_name_taken_by_general', 'private topic cannot reuse a general name');
select throws_ok($$insert into public.topics (name) values ('CHEMISTRY')$$, '23505', null, 'general topic names unique, case-insensitive');
select throws_ok($$insert into public.question_sets (topic_id, owner_id, name, is_general, origin) values ('00000000-0000-0000-0000-000000000102', '00000000-0000-0000-0000-0000000000a1', 'G', true, 'manual')$$,
  'P0001', 'general_set_needs_general_topic', 'general set must be under a general topic');
select throws_ok($$insert into public.questions (set_id, position, text, options, correct_index) values ('00000000-0000-0000-0000-000000000201', 0, 'Q', array['a','b','c'], 0)$$, '23514', null, 'exactly 4 options');
select throws_ok($$insert into public.questions (set_id, position, text, options, correct_index) values ('00000000-0000-0000-0000-000000000201', 0, 'Q', array['Paris','paris ','Rome','Oslo'], 0)$$, '23514', null, 'options unique case-insensitively after trim');
select throws_ok($$insert into public.questions (set_id, position, text, options, correct_index) values ('00000000-0000-0000-0000-000000000201', 0, 'Q', array['a','b','c','d'], 4)$$, '23514', null, 'correct_index 0-3');
select lives_ok($$insert into public.questions (set_id, position, text, options, correct_index, status) values ('00000000-0000-0000-0000-000000000201', 0, 'Capital of France?', array['Paris','Rome','Berlin','Madrid'], 0, 'published')$$, 'valid question');
select throws_ok($$insert into public.games (code, set_ids, question_count) values ('K7Q2P0', '{}', 1)$$, '23514', null, 'game code alphabet excludes 0/O/1/I/L');
select lives_ok($$insert into public.games (id, code, set_ids, question_count) values ('00000000-0000-0000-0000-000000000301', 'K7Q2PX', '{}', 1)$$, 'valid game');
select throws_ok($$insert into public.game_players (game_id, nickname, avatar) values ('00000000-0000-0000-0000-000000000301', 'Riya', '9-0-0')$$, '23514', null, 'avatar code 0-7 each');
select throws_ok($$insert into public.game_players (game_id, nickname, avatar) values ('00000000-0000-0000-0000-000000000301', '   ', '1-2-3')$$, '23514', null, 'nickname 1-20 after trim');
select * from finish();
rollback;
```

- [ ] **Step 3: Run it and confirm it fails**

Run: `npm run test:db`
Expected: FAIL (`relation "public.topics" does not exist`).

- [ ] **Step 4: Write `supabase/migrations/20261214000001_schema.sql`**

Every table and column exactly as in spec 01, plus these decisions:
- Don't create the pgTAP extension in migrations: `supabase test db` provides it.
- `question_options_valid(opts text[])`: immutable SQL function. True when `cardinality = 4`, every `btrim(o)` has length 1–200, and `count(distinct lower(btrim(o))) = 4`. Used in a `CHECK` on `questions.options` and `game_questions.options`.
- Text length checks use `char_length(btrim(x))`; `topics.name` and `game_players.nickname` also `CHECK (x = btrim(x))`.
- `games.code` `CHECK (code ~ '^[ABCDEFGHJKMNPQRSTUVWXYZ23456789]{6}$')` + `UNIQUE`. `game_players.avatar` `CHECK (avatar ~ '^[0-7]-[0-7]-[0-7]$')`.
- Unique indexes: `topics_general_name_uq on topics (lower(name)) where owner_id is null`; `topics_private_name_uq on topics (owner_id, lower(name)) where owner_id is not null`; `game_players_nick_uq on game_players (game_id, lower(nickname))`; plus `(game_id, user_id)`, `answers (player_id, question_index)`, `game_questions (game_id, index)`.
- Status/enum columns use `CHECK (x in (...))` with the values from spec 01. Defaults: `questions.status = 'draft'`, `topics.icon = 'book'`, `games.status = 'lobby'`, `games.time_per_question_sec = 20`, `games.set_ids = '{}'`, `games.last_activity_at = now()`.
- Trigger `topics_private_name_check` (before insert/update): if `owner_id is not null` and a general topic has the same `lower(btrim(name))`, `raise exception 'topic_name_taken_by_general'`.
- Trigger `question_sets_general_check` (before insert/update): if `is_general` and the topic's `owner_id is not null`, `raise exception 'general_set_needs_general_topic'`.
- Trigger function `set_updated_at()` on `question_sets`, `questions`.
- Foreign keys and on-delete rules exactly per spec 01 § Account deletion and foreign keys. `question_sets.owner_id` is `on delete set null`. Private sets are removed by trigger `delete_private_sets_before_user_delete` on `auth.users` (before delete): `delete from public.question_sets where owner_id = old.id and not is_general`.

- [ ] **Step 5: Apply and run the tests**

Run: `npm run db:reset && npm run test:db`
Expected: PASS (`schema.test.sql .. ok`, 11 tests).

- [ ] **Step 6: Commit**

```bash
git add supabase
git commit -m "feat(db): schema with constraints and deletion rules"
```

---

### Task 3: Row Level Security, general-set listing, account deletion

**Files:**
- Create: `supabase/migrations/20261214000002_rls.sql`
- Test: `supabase/tests/rls.test.sql`

**Interfaces:**
- Consumes: Task 2 tables.
- Produces: `public.is_host() returns boolean`; `public.list_general_sets(p_topic_id uuid default null) returns table (id uuid, topic_id uuid, name text, published_count bigint)` (callable by hosts; used by Plan 2's dashboard).

- [ ] **Step 1: Write the failing test** `supabase/tests/rls.test.sql`

The test file defines a helper `tests.act_as(uid uuid, anon boolean)`, which runs `set local role authenticated` and `set local request.jwt.claims = json_build_object('sub', uid, 'role', 'authenticated', 'is_anonymous', anon)::text`. Fixtures (as postgres): host A `…a1`, host B `…b1`, admin `…ad`, guest `…0c9` (`is_anonymous = true`); general topic `…101`; A's private topic `…102`; B's private topic `…103`; admin's general set `…209` in `…101` with 1 published question; B's private set `…203` in `…103` with 1 question; a game with one player row (`user_id = …a1`) and the game's `host_id = …a1`.
Assertions (`plan(12)`):
```sql
select tests.act_as('…a1', false);
select is((select count(*) from public.topics)::int, 2, 'A sees general + own topics only');
select is((select count(*) from public.question_sets where id = '…203')::int, 0, 'A cannot see B''s set');
select is((select count(*) from public.questions)::int, 0, 'A cannot read general or B''s questions');
select is((select published_count from public.list_general_sets('…101') where id = '…209')::int, 1, 'general set listed with count');
select lives_ok($$insert into public.topics (name, owner_id) values ('Physics A', '…a1')$$, 'A creates own private topic');
select throws_ok($$insert into public.topics (name, owner_id) values ('Hack', '…b1')$$, '42501', null, 'cannot create topic for B');
select throws_ok($$insert into public.question_sets (topic_id, owner_id, name, is_general, origin) values ('…101', '…a1', 'G', true, 'manual')$$, '42501', null, 'hosts cannot create general sets');
select is((select count(*) from public.games)::int + (select count(*) from public.game_players)::int + (select count(*) from public.answers)::int + (select count(*) from public.game_questions)::int, 0, 'game tables deny-all to clients');
select tests.act_as('…0c9', true);
select is((select count(*) from public.topics)::int, 0, 'guest sees no topics');
select is((select count(*) from public.list_general_sets())::int, 0, 'guest gets no general sets');
reset role;
delete from auth.users where id = '…a1';
select is((select count(*) from public.topics where owner_id = '…a1')::int, 0, 'deleting A removes A''s private topics');
select ok((select host_id is null from public.games limit 1) and (select user_id is null from public.game_players limit 1), 'games and player rows survive with nulls');
select * from finish();
```
(Write full UUIDs in the file; `…` here is shorthand.)

- [ ] **Step 2: Run it and confirm it fails**

Run: `npm run db:reset && npm run test:db`
Expected: FAIL (`function public.is_host() does not exist` / RLS counts wrong).

- [ ] **Step 3: Write `supabase/migrations/20261214000002_rls.sql`**

- `enable row level security` on all 8 tables.
- `is_host()`: `stable` SQL, `auth.uid() is not null and coalesce((auth.jwt() ->> 'is_anonymous')::boolean, false) = false`.
- Policies (all `to authenticated`, all include `public.is_host()`):
  - `topics_select`: `owner_id is null or owner_id = auth.uid()`; `topics_insert` check / `topics_update` / `topics_delete`: `owner_id = auth.uid()`.
  - `sets_select_own` / `sets_update_own` / `sets_delete_own`: `owner_id = auth.uid()`; `sets_insert_own` check `owner_id = auth.uid() and is_general = false`.
  - `questions_owner_all` (`for all`): `exists (select 1 from public.question_sets s where s.id = set_id and s.owner_id = auth.uid())`.
  - `documents_select_own`: `owner_id = auth.uid()`.
  - `games`, `game_questions`, `game_players`, `answers`: **no policies** (deny-all).
- `list_general_sets`: `security definer`, `set search_path = ''`. Returns nothing unless `public.is_host()`. Joins `question_sets` (`is_general`) with the count of `questions` where `status = 'published'`, filtered by `p_topic_id` when it's given. `revoke execute … from public, anon; grant execute … to authenticated`.

- [ ] **Step 4: Run the tests and confirm they pass**

Run: `npm run db:reset && npm run test:db`
Expected: PASS (schema 11 + rls 12).

- [ ] **Step 5: Commit**

```bash
git add supabase
git commit -m "feat(db): row level security and general set listing"
```

---

### Task 4: Supabase clients, session refresh, role checks, env

**Files:**
- Create: `lib/supabase/client.ts`, `lib/supabase/server.ts`, `lib/supabase/admin.ts`, `proxy.ts` (or `middleware.ts` if `next --version` < 16), `lib/auth/roles.ts`, `.env.example`, `.env.local` (not committed)
- Test: `lib/auth/roles.test.ts`

**Interfaces:**
- Produces:
  - `createClient(): SupabaseClient` (browser, `lib/supabase/client.ts`)
  - `createClient(): Promise<SupabaseClient>` (server components and route handlers, cookie-based, `lib/supabase/server.ts`)
  - `createAdminClient(): SupabaseClient` (service role, server-only, `lib/supabase/admin.ts`)
  - `parseAdminEmails(raw: string | undefined): Set<string>`
  - `isAdminEmail(email: string | null | undefined, raw?: string): boolean` (defaults `raw` to `process.env.ADMIN_EMAILS`)
  - `isHostUser(user: Pick<User, "is_anonymous"> | null): boolean`
  - `requireHost(): Promise<User>` (redirects to `/login` unless `isHostUser`)
  - `requireAdmin(): Promise<User>` (`notFound()` unless the host's email is an admin email)

- [ ] **Step 1: Write the failing test** `lib/auth/roles.test.ts`

```ts
import { vi } from "vitest";
const redirect = vi.fn((p: string) => { throw new Error(`REDIRECT:${p}`); });
vi.mock("next/navigation", () => ({ redirect, notFound: () => { throw new Error("NOT_FOUND"); } }));
const getUser = vi.fn();
vi.mock("@/lib/supabase/server", () => ({ createClient: async () => ({ auth: { getUser } }) }));
import { parseAdminEmails, isAdminEmail, isHostUser, requireHost } from "./roles";

test("parseAdminEmails trims, lowercases, drops empties", () => {
  expect(parseAdminEmails(" A@x.com , b@Y.com,,")).toEqual(new Set(["a@x.com", "b@y.com"]));
  expect(parseAdminEmails(undefined).size).toBe(0);
});
test("isAdminEmail ignores case and spaces", () => {
  expect(isAdminEmail(" ME@X.com ", "me@x.com")).toBe(true);
  expect(isAdminEmail("other@x.com", "me@x.com")).toBe(false);
  expect(isAdminEmail(null, "me@x.com")).toBe(false);
});
test("isHostUser", () => {
  expect(isHostUser(null)).toBe(false);
  expect(isHostUser({ is_anonymous: true })).toBe(false);
  expect(isHostUser({ is_anonymous: false })).toBe(true);
});
test("requireHost redirects anonymous users to /login", async () => {
  getUser.mockResolvedValueOnce({ data: { user: { id: "g", is_anonymous: true } } });
  await expect(requireHost()).rejects.toThrow("REDIRECT:/login");
});
test("requireHost returns a signed-in host", async () => {
  getUser.mockResolvedValueOnce({ data: { user: { id: "h", is_anonymous: false, email: "h@x.com" } } });
  await expect(requireHost()).resolves.toMatchObject({ id: "h" });
});
```

- [ ] **Step 2: Run it and confirm it fails**

Run: `npm test -- lib/auth`
Expected: FAIL (cannot resolve `./roles`).

- [ ] **Step 3: Implement the clients, `proxy.ts`, and `lib/auth/roles.ts`**

Follow the current `@supabase/ssr` Next.js guide: browser client via `createBrowserClient`; server client via `createServerClient` with `cookies()` `getAll`/`setAll`; session refresh in `proxy.ts` (exported `proxy`; on Next < 16, `middleware.ts` exporting `middleware`), calling `supabase.auth.getUser()`, with a matcher that skips `_next/static`, `_next/image`, and image files. `requireHost` uses `auth.getUser()` (not `getSession`). The admin client uses `SUPABASE_SERVICE_ROLE_KEY` with `auth: { persistSession: false }`.

- [ ] **Step 4: Run the tests and confirm they pass**

Run: `npm test -- lib/auth`
Expected: PASS (5 tests).

- [ ] **Step 5: Write the env files**

`.env.example` (committed), with placeholder values: `NEXT_PUBLIC_SUPABASE_URL=`, `NEXT_PUBLIC_SUPABASE_ANON_KEY=`, `SUPABASE_SERVICE_ROLE_KEY=`, `ADMIN_EMAILS=`. Create `.env.local` from `npx supabase status -o env`: the API URL, the anon (or "publishable") key, and the service_role (or "secret") key, whichever names this CLI version prints. Set `ADMIN_EMAILS` to the owner's admin email (prerequisites). Check that `git status` doesn't list `.env.local`.

- [ ] **Step 6: Commit**

```bash
git add -A   # .env.local is gitignored (Task 1)
git commit -m "feat(auth): supabase clients, session refresh, role checks"
```

---

### Task 5: Host sign-in (magic link + 6-digit code), sign-out, page guard

**Files:**
- Create: `app/login/page.tsx`, `app/login/LoginForm.tsx`, `app/auth/confirm/route.ts`, `app/auth/signout/route.ts`, `app/dashboard/page.tsx` (minimal; themed in Task 8), `supabase/templates/magic_link.html`, `supabase/templates/confirmation.html`, `playwright.config.ts`, `e2e/helpers.ts`, `e2e/auth.spec.ts`
- Modify: `supabase/config.toml`

**Interfaces:**
- Consumes: `createClient` (browser and server), `requireHost`, `createAdminClient`.
- Produces: routes `/login`, `GET /auth/confirm?token_hash&type&next`, `POST /auth/signout`, `/dashboard` (host-only; shows "Signed in as {email}"). E2E helpers `newEmail(): string`, `getOtp(email: string): Promise<{ otp: string; hashedToken: string }>`, `signIn(page: Page, email?: string): Promise<string>`.

- [ ] **Step 1: Email templates and config**

Both templates contain the link `{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=email&next=/dashboard` and the line "Or enter this code: **{{ .Token }}**". Subject: `Your Learnmaxxing sign-in code: {{ .Token }}`. In `config.toml`, set `[auth.email.template.magic_link]` and `[auth.email.template.confirmation]` to those subjects and `content_path`s. Restart the stack: `npx supabase stop && npm run db:start`.

- [ ] **Step 2: Playwright config and helpers**

`playwright.config.ts`: `baseURL: "http://localhost:3000"`; `webServer: { command: "npm run dev", url: "http://localhost:3000", reuseExistingServer: true, env: { ADMIN_EMAILS: "admin@test.dev" } }`; Chromium only. `e2e/helpers.ts`: `process.loadEnvFile(".env.local")` (Node built-in, no dotenv). `newEmail()` returns `e2e+<random>@test.dev`. `getOtp(email)` runs `admin.auth.admin.createUser({ email, email_confirm: true })` (ignore "already registered"), then `admin.auth.admin.generateLink({ type: "magiclink", email })`, and returns `properties.email_otp` and `properties.hashed_token`. `signIn(page, email)` fills the login form, calls `getOtp`, enters the code, waits for `/dashboard`, and returns the email.

- [ ] **Step 3: Write the failing test** `e2e/auth.spec.ts`

```ts
import { test, expect } from "@playwright/test";
import { newEmail, getOtp, signIn } from "./helpers";

test("code sign-in lands on dashboard", async ({ page }) => {
  const email = await signIn(page, newEmail());
  await expect(page.getByText(`Signed in as ${email}`)).toBeVisible();
});
test("wrong code shows the error", async ({ page }) => {
  await page.goto("/login");
  await page.getByLabel("Email").fill(newEmail());
  await page.getByRole("button", { name: "Send sign-in email" }).click();
  await page.getByLabel("6-digit code").fill("000000");
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.getByText("That code is wrong or expired. Request a new one.")).toBeVisible();
  await expect(page.getByLabel("6-digit code")).toBeVisible();
});
test("magic link works in a fresh browser context", async ({ browser }) => {
  const email = newEmail();
  const { hashedToken } = await getOtp(email);
  const ctx = await browser.newContext();
  const page = await ctx.newPage();
  await page.goto(`/auth/confirm?token_hash=${hashedToken}&type=email&next=/dashboard`);
  await expect(page.getByText(`Signed in as ${email}`)).toBeVisible();
});
test("confirm route ignores external next", async ({ page }) => {
  const { hashedToken } = await getOtp(newEmail());
  await page.goto(`/auth/confirm?token_hash=${hashedToken}&type=email&next=https://evil.example`);
  await expect(page).toHaveURL(/\/dashboard$/);
});
test("signed-out visitor is sent to login", async ({ page }) => {
  await page.goto("/dashboard");
  await expect(page).toHaveURL(/\/login$/);
});
test("sign out returns to landing and locks the dashboard", async ({ page }) => {
  await signIn(page, newEmail());
  await page.getByRole("button", { name: "Sign out" }).click();
  await expect(page).toHaveURL("http://localhost:3000/");
  await page.goto("/dashboard");
  await expect(page).toHaveURL(/\/login$/);
});
```

- [ ] **Step 4: Run it and confirm it fails**

Run: `npm run test:e2e -- e2e/auth.spec.ts`
Expected: FAIL (no `/login` page / labels not found).

- [ ] **Step 5: Implement the sign-in flow**

- `LoginForm` (client), step 1: an input labelled "Email" and a button "Send sign-in email" → `signInWithOtp({ email, options: { shouldCreateUser: true, emailRedirectTo: `${location.origin}/auth/confirm` } })`. Step 2 text: "We sent a sign-in link and a 6-digit code to {email}." An input labelled "6-digit code" (`inputMode="numeric"`, `autoComplete="one-time-code"`, maxLength 6), a button "Sign in" → `verifyOtp({ email, token, type: "email" })` → `router.replace("/dashboard")`, and a button "Send a new code". Errors: wrong or expired → "That code is wrong or expired. Request a new one."; HTTP 429 → "Too many attempts. Wait a minute and try again."
- `/auth/confirm` GET: `verifyOtp({ type, token_hash })`. On success, redirect to `next` only if it starts with `/` and not `//`, otherwise `/dashboard`. On failure, `/login?error=link`, where the login page shows "That sign-in link expired. Enter your email to get a new one."
- `/auth/signout` POST: `signOut()` → redirect `/` (303).
- `/dashboard`: `const user = await requireHost()`; renders "Signed in as {user.email}" and a `<form action="/auth/signout" method="post">` with a button "Sign out".

- [ ] **Step 6: Run the tests and confirm they pass**

Run: `npm run test:e2e -- e2e/auth.spec.ts`
Expected: PASS (6 tests).

- [ ] **Step 7: Commit**

```bash
git add -A
git commit -m "feat(auth): magic link + 6-digit code sign-in and sign-out"
```

---

### Task 6: Avatar code and `<Avatar>` component

**Files:**
- Create: `lib/avatar/code.ts`, `components/avatar/parts.tsx`, `components/avatar/Avatar.tsx`
- Test: `lib/avatar/code.test.ts`, `components/avatar/Avatar.test.tsx`

**Interfaces:**
- Produces:
  - `AVATAR_COLOURS: readonly string[]` = `["#d42a46","#0f7f74","#f59e0b","#6a45f5","#2563eb","#16a34a","#db2777","#64748b"]`
  - `AVATAR_FACES: readonly string[]` = `["happy","shades","glasses","wink","cyclops","sleepy","surprised","determined"]`
  - `AVATAR_HATS: readonly string[]` = `["none","crown","cap","top-hat","antenna","bow","headphones","grad-cap"]`
  - `type AvatarParts = { colour: number; face: number; hat: number }`
  - `parseAvatarCode(code: unknown): AvatarParts | null`, `formatAvatarCode(p: AvatarParts): string`, `isAvatarCode(code: unknown): code is string`, `randomAvatarCode(random?: () => number): string`, `FALLBACK_AVATAR = "7-0-0"`
  - `renderFace(index: number): JSX.Element`, `renderHat(index: number): JSX.Element | null` (`parts.tsx`, 64×64 viewBox, body circle `cx=32 cy=36 r=24`)
  - `<Avatar code: string; label: string; size?: number /* default 32 */ />`

- [ ] **Step 1: Write the failing tests**

`lib/avatar/code.test.ts`:
```ts
import { parseAvatarCode, formatAvatarCode, isAvatarCode, randomAvatarCode } from "./code";
test("parses a valid code", () => expect(parseAvatarCode("3-5-1")).toEqual({ colour: 3, face: 5, hat: 1 }));
test.each(["9-0-0", "1-2", " 1-2-3", "1-2-3 ", "a-b-c", "", "01-2-3", null, 123, undefined])(
  "rejects %p", (c) => { expect(parseAvatarCode(c)).toBeNull(); expect(isAvatarCode(c)).toBe(false); });
test("format(parse(x)) round-trips all 512 codes", () => {
  for (let c = 0; c < 8; c++) for (let f = 0; f < 8; f++) for (let h = 0; h < 8; h++) {
    const code = `${c}-${f}-${h}`;
    expect(formatAvatarCode(parseAvatarCode(code)!)).toBe(code);
  }
});
test("random uses the injected source", () => {
  expect(randomAvatarCode(() => 0)).toBe("0-0-0");
  expect(randomAvatarCode(() => 0.9999)).toBe("7-7-7");
});
test("1000 random codes are all valid", () => {
  for (let i = 0; i < 1000; i++) expect(isAvatarCode(randomAvatarCode())).toBe(true);
});
```
`components/avatar/Avatar.test.tsx`:
```tsx
import { render, screen } from "@testing-library/react";
import { Avatar } from "./Avatar";
import { AVATAR_COLOURS } from "@/lib/avatar/code";
test("is an image named after the player, sized as asked", () => {
  render(<Avatar code="3-5-1" label="Riya" size={48} />);
  const img = screen.getByRole("img", { name: "Riya" });
  expect(img).toHaveAttribute("width", "48");
  expect(img.querySelector('[data-part="body"]')).toHaveAttribute("fill", AVATAR_COLOURS[3]);
});
test("hat 0 draws no hat; hat 1 draws one", () => {
  const { container, rerender } = render(<Avatar code="0-0-0" label="A" />);
  expect(container.querySelector('[data-part="hat"]')).toBeNull();
  rerender(<Avatar code="0-0-1" label="A" />);
  expect(container.querySelector('[data-part="hat"]')).not.toBeNull();
});
test("invalid code renders the fallback instead of crashing", () => {
  render(<Avatar code="zzz" label="Sam" />);
  expect(screen.getByRole("img", { name: "Sam" }).querySelector('[data-part="body"]')).toHaveAttribute("fill", AVATAR_COLOURS[7]);
});
test("all 512 combinations render at 24 px", () => {
  for (let c = 0; c < 8; c++) for (let f = 0; f < 8; f++) for (let h = 0; h < 8; h++) {
    const { unmount } = render(<Avatar code={`${c}-${f}-${h}`} label="x" size={24} />);
    unmount();
  }
});
```

- [ ] **Step 2: Run them and confirm they fail**

Run: `npm test -- avatar`
Expected: FAIL (modules not found).

- [ ] **Step 3: Implement `lib/avatar/code.ts`, `parts.tsx`, `Avatar.tsx`**

`randomAvatarCode`: each part is `Math.floor(random() * 8)`, clamped to 7. Parts: original simple shapes in the style of the approved mockup (`.superpowers/brainstorm/*/content/avatars.html`, option B). One stroke width (2.5 at the 64 viewBox), ink `#1d1147` for features, the body from `AVATAR_COLOURS`, and the face group drawn on the body (`data-part="face"`). `renderHat(0)` returns `null`; other hats sit above the body inside `<g data-part="hat">`. `Avatar` renders `<svg role="img" aria-label={label} width={size} height={size} viewBox="0 0 64 64">` with a body `<circle data-part="body" fill=…>`, the face, and the hat. An invalid code uses `FALLBACK_AVATAR`.

- [ ] **Step 4: Run the tests and confirm they pass**

Run: `npm test -- avatar`
Expected: PASS (18 tests).

- [ ] **Step 5: Commit**

```bash
git add lib/avatar components/avatar
git commit -m "feat(avatar): avatar code and SVG character component"
```

---

### Task 7: Avatar picker, profile persistence, `/profile` page

**Files:**
- Create: `components/avatar/AvatarPicker.tsx`, `lib/avatar/profile.ts`, `app/profile/page.tsx`, `app/profile/ProfileForm.tsx`, `e2e/avatar.spec.ts`
- Test: `components/avatar/AvatarPicker.test.tsx`, `lib/avatar/profile.test.ts`

**Interfaces:**
- Consumes: Task 6 exports, `requireHost`, browser `createClient`, `signIn` (e2e).
- Produces:
  - `<AvatarPicker value: string; onChange: (code: string) => void; random?: () => number />`
  - `readProfile(user: { user_metadata?: Record<string, unknown>; email?: string | null } | null, random?: () => number): { avatar: string; nickname: string }`. Nickname = `last_nickname` trimmed and cut to 20, or else the email's local part cut to 20, or else `""`.
  - `saveProfile(supabase: SupabaseClient, p: { avatar: string; nickname: string }): Promise<{ error: string | null }>`
  - Route `/profile` (host-only in this plan; Plan 3 reuses the picker and profile functions for guests).

- [ ] **Step 1: Write the failing tests**

`lib/avatar/profile.test.ts`:
```ts
import { vi } from "vitest";
import { readProfile, saveProfile } from "./profile";
test("keeps a valid avatar and nickname", () => {
  expect(readProfile({ user_metadata: { avatar: "1-2-3", last_nickname: " Riya " } })).toEqual({ avatar: "1-2-3", nickname: "Riya" });
});
test.each(["zzz", "7-7-9", 42, undefined])("readProfile falls back on invalid avatar %p", (bad) => {
  expect(readProfile({ user_metadata: { avatar: bad } }, () => 0).avatar).toBe("0-0-0");
});
test("nickname falls back to email local part, max 20", () => {
  expect(readProfile({ user_metadata: {}, email: "averyveryverylongname123@x.com" }).nickname).toBe("averyveryverylongnam");
  expect(readProfile(null, () => 0)).toEqual({ avatar: "0-0-0", nickname: "" });
});
test("saveProfile validates before calling updateUser", async () => {
  const updateUser = vi.fn().mockResolvedValue({ error: null });
  const sb = { auth: { updateUser } } as any;
  expect(await saveProfile(sb, { avatar: "9-9-9", nickname: "Riya" })).toEqual({ error: "Pick a valid character." });
  expect(await saveProfile(sb, { avatar: "1-2-3", nickname: "   " })).toEqual({ error: "Nickname must be 1–20 characters." });
  expect(updateUser).not.toHaveBeenCalled();
  expect(await saveProfile(sb, { avatar: "1-2-3", nickname: " Riya " })).toEqual({ error: null });
  expect(updateUser).toHaveBeenCalledWith({ data: { avatar: "1-2-3", last_nickname: "Riya" } });
});
```
`components/avatar/AvatarPicker.test.tsx`:
```tsx
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { vi } from "vitest";
import { AvatarPicker } from "./AvatarPicker";
test("choosing a face changes only the face", async () => {
  const onChange = vi.fn();
  render(<AvatarPicker value="2-0-5" onChange={onChange} />);
  await userEvent.click(screen.getByRole("radio", { name: "Face: wink" }));
  expect(onChange).toHaveBeenCalledWith("2-3-5");
});
test("current parts are checked", () => {
  render(<AvatarPicker value="2-0-5" onChange={() => {}} />);
  expect(screen.getByRole("radio", { name: "Hat: bow" })).toHaveAttribute("aria-checked", "true");
});
test("Random uses the injected source", async () => {
  const onChange = vi.fn();
  render(<AvatarPicker value="2-0-5" onChange={onChange} random={() => 0} />);
  await userEvent.click(screen.getByRole("button", { name: "Random" }));
  expect(onChange).toHaveBeenCalledWith("0-0-0");
});
```
`e2e/avatar.spec.ts`:
```ts
import { test, expect } from "@playwright/test";
import { newEmail, signIn } from "./helpers";
test("character and nickname persist across reloads", async ({ page }) => {
  await signIn(page, newEmail());
  await page.goto("/profile");
  await page.getByRole("radio", { name: "Colour: 4" }).click();
  await page.getByRole("radio", { name: "Face: wink" }).click();
  await page.getByRole("radio", { name: "Hat: crown" }).click();
  await page.getByLabel("Nickname").fill("Riya");
  await page.getByRole("button", { name: "Save" }).click();
  await expect(page.getByText("Saved!")).toBeVisible();
  await page.reload();
  await expect(page.getByRole("radio", { name: "Face: wink" })).toHaveAttribute("aria-checked", "true");
  await expect(page.getByLabel("Nickname")).toHaveValue("Riya");
});
```

- [ ] **Step 2: Run them and confirm they fail**

Run: `npm test -- avatar/profile AvatarPicker && npm run test:e2e -- e2e/avatar.spec.ts`
Expected: FAIL (modules / route missing).

- [ ] **Step 3: Implement the picker, the profile functions, and `/profile`**

Picker: a large `<Avatar size={96}>` preview; three `role="radiogroup"`s labelled "Colour", "Face", and "Hat", with 8 `role="radio"` buttons each. Each button shows a mini `Avatar` (size 40) that varies only that part. Names: `Colour: {1–8}` (1-based for people), `Face: {AVATAR_FACES[i]}`, `Hat: {AVATAR_HATS[i]}`. Arrow keys move within a group. A button "Random" (🎲 icon) sits alongside. `/profile`: `requireHost()`, then `readProfile(user)` passed to `ProfileForm`, which has the picker, an input labelled "Nickname" (maxLength 20), and a "Save" button calling `saveProfile` with the browser client. It shows "Saved!" or the returned error.

- [ ] **Step 4: Run the tests and confirm they pass**

Run: `npm test && npm run test:e2e -- e2e/avatar.spec.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add -A
git commit -m "feat(avatar): character picker and saved profile"
```

---

### Task 8: Landing page, themed dashboard shell, privacy page, game-code input

**Files:**
- Create: `lib/game/code.ts`, `components/JoinCodeForm.tsx`, `app/privacy/page.tsx`, `e2e/pages.spec.ts`
- Modify: `app/page.tsx`, `app/dashboard/page.tsx`, `app/layout.tsx`
- Test: `lib/game/code.test.ts`

**Interfaces:**
- Consumes: `requireHost`, `isAdminEmail`, `readProfile`, `<Avatar>`, Phosphor icons.
- Produces: `GAME_CODE_ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789"`, `normalizeGameCode(input: string): string`, `isValidGameCode(code: string): boolean` (Plan 3 reuses all three); `<JoinCodeForm />` (navigates to `/play/{CODE}`).

- [ ] **Step 1: Write the failing tests**

`lib/game/code.test.ts`:
```ts
import { normalizeGameCode, isValidGameCode } from "./code";
test.each([["k7q 2px", "K7Q2PX"], ["k7q-2px", "K7Q2PX"], ["  K7Q2PX ", "K7Q2PX"]])("normalizes %p", (i, o) =>
  expect(normalizeGameCode(i)).toBe(o));
test("valid code", () => expect(isValidGameCode("K7Q2PX")).toBe(true));
test.each(["K7Q2P0", "K7Q2PO", "K7Q2PI", "K7Q2PL", "K7Q2P1", "K7Q2P", "K7Q2PXX", ""])("rejects %p", (c) =>
  expect(isValidGameCode(c)).toBe(false));
```
`e2e/pages.spec.ts`:
```ts
import { test, expect } from "@playwright/test";
import { signIn, newEmail } from "./helpers";
test("landing: join box and sign-in link", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByLabel("Game code")).toBeVisible();
  await expect(page.getByRole("link", { name: "Sign in to host" })).toHaveAttribute("href", "/login");
});
test("invalid code shows a message", async ({ page }) => {
  await page.goto("/");
  await page.getByLabel("Game code").fill("k7q2p0");
  await page.getByRole("button", { name: "Join" }).click();
  await expect(page.getByText("That's not a valid game code.")).toBeVisible();
});
test("valid code goes to the game page", async ({ page }) => {
  await page.goto("/");
  await page.getByLabel("Game code").fill("k7q 2px");
  await page.getByRole("button", { name: "Join" }).click();
  await expect(page).toHaveURL(/\/play\/K7Q2PX$/);
});
test("privacy page", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("link", { name: "Privacy" }).click();
  await expect(page.getByRole("heading", { name: "Privacy" })).toBeVisible();
});
test("dashboard shell for a host", async ({ page }) => {
  await signIn(page, newEmail());
  await expect(page.getByText("No topics yet.")).toBeVisible();
  await expect(page.getByRole("link", { name: "Edit character" })).toHaveAttribute("href", "/profile");
  await expect(page.getByText("Admin", { exact: true })).toHaveCount(0);
});
test("admin badge for the admin email", async ({ page }) => {
  await signIn(page, "admin@test.dev");
  await expect(page.getByText("Admin", { exact: true })).toBeVisible();
});
```

- [ ] **Step 2: Run them and confirm they fail**

Run: `npm test -- lib/game && npm run test:e2e -- e2e/pages.spec.ts`
Expected: FAIL.

- [ ] **Step 3: Implement**

- `lib/game/code.ts`: `normalizeGameCode` uppercases and strips whitespace and `-`. `isValidGameCode` tests against `^[ALPHABET]{6}$`.
- `JoinCodeForm` (client): an input labelled "Game code" (`autoCapitalize="characters"`, maxLength 8) and a big yellow "Join" button. Invalid → "That's not a valid game code."; valid → `router.push('/play/' + code)`.
- Landing `/`: a "Learnmaxxing" wordmark (`font-display`, weight 900), the tagline "Study together. Win together.", the `JoinCodeForm` on a white card, and the link "Sign in to host" → `/login`.
- Dashboard: header with `<Avatar>` (from `readProfile(user)`, size 40), the nickname, "Signed in as {email}", an "Admin" badge when `isAdminEmail(user.email)`, the link "Edit character" → `/profile`, and the "Sign out" form. Body: a white card "No topics yet." (Plan 2 replaces it). Phosphor `fill` icons on the buttons (SignOut, PencilSimple).
- `/privacy`: heading "Privacy". Sections: what we store (host email; a guest session ID in your browser; nicknames and characters; question sets you create; uploaded documents only until they're processed, then deleted; game results and answers, kept so rankings and reviews stay viewable); AI processing (imported documents are sent to Anthropic's Claude API to draft questions); deletion ("Ask the site owner to delete your account").
- Layout footer: the link "Privacy" → `/privacy`.
- Style everything with the Task 1 tokens: white cards (radius 16), yellow primary buttons with ink text, `font-display` headings.

- [ ] **Step 4: Run everything**

Run: `npm test && npm run test:db && npm run test:e2e && npm run build`
Expected: all PASS; build succeeds.

- [ ] **Step 5: Commit**

```bash
git add -A
git commit -m "feat: landing, themed dashboard shell, privacy page, join code input"
```

---

## Done when

- `npm test`, `npm run test:db`, `npm run test:e2e`, and `npm run build` all pass on a fresh `npm run db:reset`.
- Manually: sign in with your admin email (the code arrives in local Supabase's mail viewer, shown by `npx supabase status`), see the Admin badge, build a character on `/profile`, reload it, and sign out.
