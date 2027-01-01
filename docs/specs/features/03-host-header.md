# Story #3 — Shared host header

Part of [data model & security → Roles and auth](../01-data-model-and-security.md#roles-and-auth) · Issue [#3](https://github.com/adityaRajGit/learnmaxxing/issues/3) · [Plan](../../plans/features/03-host-header.md)

## Intent

A signed-in host can sign out, or get back to the dashboard, from any host page. Today only `/dashboard` has a Sign out button, and `/profile` has no way back.

## Requirements

1. One `HostHeader` component shows the host's character, nickname, "Signed in as …", the Admin badge (admins only), and three actions: **Dashboard**, **Edit character**, **Sign out**.
2. `/dashboard` and `/profile` use it. Every later host page does too.
3. The link to the page you are on is marked with `aria-current="page"`, so screen readers announce it, and is underlined.
4. Saving a new character or nickname on `/profile` updates the header without a reload.
5. The header wraps on a phone: nothing overflows at 360 px.

## Acceptance checks

- A host signs out from `/profile`, lands on `/`, and `/dashboard` then asks for sign-in.
- A non-admin never sees the Admin badge.
- The existing end-to-end tests pass unchanged.

## Out of scope

Public pages (`/`, `/privacy`, `/login`) and the game pages, which serve guests too.
