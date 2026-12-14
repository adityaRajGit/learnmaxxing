# Learnmaxxing — Overview

Status: **approved** · 2026-12-14 · rev 2

## Intent

A quiz site for **studying with friends, live**. A student imports the documents their professor shared (or a CSV, or types questions), organises them by topic, and plays a live quiz with friends before the exam. Everyone answers the same 4-option question at the same moment against a timer. Rankings update as the game goes. A final ranking and a question-by-question review close the game.

The site owner (admin) also publishes **general question sets** for common topics, which any signed-in user can play.

## Why

The owner's example: an end-semester exam is coming up. A student imports the professor's documents, which AI turns into questions, and plays them with friends in real time. Competing makes revising fun. The review afterwards shows weak spots. General sets give everyone something to play before they've imported anything.

## Goals

- Friends join a game in under 30 seconds: open link → type nickname → in. No sign-up for players.
- Every player sees the same question at the same time (within ~0.5 s) with a shared countdown.
- Live ranking throughout, updated after every question. Final ranking at the end.
- A **review** after the game: every question, the correct answer, the explanation, your answer, and how many got it right.
- Hosts build question sets three ways: AI from a document, CSV, manual form. Every set belongs to a topic.
- The admin publishes general sets that every signed-in user can play.
- Cheating via DevTools is impossible: correct answers never reach a browser before the reveal; timing and scoring are server-side.

## Non-goals (MVP)

- Sharing user-made sets with other users. Only admin-made **general** sets are shared.
- Reading general sets' questions outside a game (users can play them, not browse their answers).
- Payments / raising AI limits (planned for much later).
- Player accounts or stats for guests. Account deletion UI (admin deletes in the Supabase dashboard on request).
- Question types other than single-answer, 4-option MCQ. No images in questions.
- Team mode, chat, pause/resume, removing players mid-game (removal is lobby-only).
- Host-only presenter/TV mode: the host always plays.
- Self-paced/asynchronous mode. (A host can still start a game alone to practise.)
- PowerPoint import (upload screen says "Save as PDF first"). AI import of documents over ~100K tokens (chunking later).
- Native mobile apps (must work in mobile browsers).

## Anti-goals (failure even if it "works")

- Friends see different questions or out-of-sync timers.
- A player can find the correct answer in DevTools or network traffic before the reveal.
- Friends are forced to create accounts to play.
- An unexpected AI bill.

## Roles

| Role | How they get in | Can do |
|---|---|---|
| **Admin** | Signed-in user whose email is in server env `ADMIN_EMAILS` | Everything a host can, plus create **general** topics and **general** sets (visible to all signed-in users). Exempt from the per-user AI limit (still counted in the site-wide daily cap) |
| **Host** | Signs up / signs in (email magic link + 6-digit code). Any non-anonymous user | Create private topics and sets; AI-import (**3 per user, lifetime**), CSV-import, type questions; host games from general sets + own sets; play in friends' games with their account |
| **Player (guest)** | Opens a game link / enters a code, picks a nickname. Supabase **anonymous** session behind the scenes | Join (lobby or late), answer, see live/final rankings and the review |

The host always plays in their own game. Caveat: a host who reviewed their own questions knows the answers. Accepted.

## Content structure

```
Topic (general by admin, or private to a user)        e.g. Chemistry
 └ Question set (general by admin, or private)        e.g. "Prof's Unit 3 notes"
    └ Questions (draft | published)
```

- General topics: a shared list curated by the admin. Users can also create **private topics** for subjects the admin hasn't covered.
- A user's private sets may live under a general topic (e.g. their "Prof's Unit 3 notes" under general *Chemistry*) or under their own private topic.
- Every import (AI document or CSV) creates a **new set**: it asks for the topic and the set name.

## Stack

| Layer | Choice |
|---|---|
| App | Next.js (App Router) + React + TypeScript, on Vercel (Hobby) |
| Database | PostgreSQL on Supabase (Free) |
| Auth | Supabase Auth: email magic link + OTP code (hosts), anonymous sign-in (players) |
| Realtime | Supabase Realtime (Broadcast + Presence) |
| Storage | Supabase Storage (documents, deleted after processing) |
| AI | Claude Haiku 5.5 (`claude-haiku-5-5`), official Anthropic TypeScript SDK, server-side only |

## Decisions and approaches considered

| Decision | Picked | Rejected / why |
|---|---|---|
| Realtime sync | **Next.js + Supabase only**: deadlines in Postgres; any client asks the server to advance; the server checks its clock and advances once | Dedicated Socket.IO game server: second service, in-memory games lost on restart; only pays off at hundreds of concurrent games. Polling and `pg_cron` were dropped |
| Pacing | **Together** (everyone on the same question) | Self-paced race: no shared reveal moment |
| Who can host | **Open sign-up** | Invite list: the owner wants anyone to host |
| Hosting plan | **Free plans** (Vercel Hobby + Supabase Free); accept the ~1-week idle pause | Paid from day 1. Upgrade path: Supabase Pro (~$25/mo) |
| Stack | **Next.js + Supabase** | ASP.NET Core + SignalR: more boilerplate; two languages |
| AI orchestration | **None**: one SDK call + validation | LangChain/LangGraph: abstraction with no payoff here |
| Content model | **Topic → question sets → questions**, with general (admin) and private (user) content | Topic = quiz (no sets); topics as labels inside one question bank |
| Game question selection | **Lobby settings**: topic, tick sets, number of questions, time per question; random pick, shuffled | Play all published questions in order |
| Late joining | **Allowed until the last question's reveal**, starting at 0 points | Refuse after Start |
| End of game | **Final ranking + question review** | Ranking only |
| AI limit | **3 imports per user, lifetime**; 200/day site-wide | 3/day: the owner wants the lifetime cap until payments exist |
| Visual style | **Playful game-show everywhere** (spec 05) | Calm study app; dark competitive |
| Avatars | **Build-your-own character** (colour × face × hat, 512 combos, original SVG), for guests too | Emoji animals; initials; photo uploads |

## Spec index

| # | Spec | Covers |
|---|---|---|
| 01 | [Data model & security](01-data-model-and-security.md) | Tables, roles, auth, RLS, secrets |
| 02 | [Question management](02-question-management.md) | Topics, sets, form, CSV import, admin general content |
| 03 | [Live game](03-live-game.md) | Lobby settings, phases, timers, scoring, late join, rankings, review |
| 04 | [AI question generation](04-ai-question-generation.md) | Document → Claude Haiku → drafts → publish; limits |
| 05 | [UI style & avatars](05-ui-style-and-avatars.md) | Playful game-show look, palette, icons, motion, custom character avatars |

Build order: 01 → 02 → 03 → 04 (AI last, as decided). 05 applies throughout.

## Pages (MVP)

| Route | Purpose |
|---|---|
| `/` | "Join game" code box + "Sign in to host" |
| `/login` | Email → magic link + 6-digit code |
| `/dashboard` | Topics with their sets, **Start game** per topic, **Import** (document / CSV), **+ New set**, AI imports left, **Recent games** |
| `/sets/[id]` | Set editor: questions, add/edit form, drafts review, publish, rename/delete |
| `/play/[code]` | Join → lobby (settings) → questions/reveals → final ranking + **Review** tab |
| `/privacy` | Plain privacy notice: what's stored (email, documents until processed, game results) |

## Glossary

- **Topic**: a subject (e.g. Chemistry). General (admin) or private (one user).
- **Question set**: a named group of questions under a topic. General or private.
- **Game**: one live play-through, identified by a 6-character code (never reused).
- **Pool**: the published questions in the sets ticked in the lobby. A game randomly picks N questions from it.
- **Phase**: `lobby`, `starting`, `question`, `reveal`, `finished`.
- **Draft / published**: question status. Only published questions enter a pool.

## Left to the builder

UI styling and component library, folder structure, testing approach, Supabase client helpers, deployment configuration.
