# Story #3 — Plan

[Spec](../../specs/features/03-host-header.md).

- [x] **Tests first.** `e2e/header.spec.ts`: sign out from `/profile`, navigate with the Dashboard link, header updates after a save, no overflow at 360 px.
- [x] **Component.** Move the `<header>` out of `app/dashboard/page.tsx` into `components/HostHeader.tsx`. It is a server component: it takes the `user` the page already loaded with `requireHost()` and the current page, so the admin check stays on the server.
- [x] **Pages.** Render it on `/dashboard` and `/profile`.
- [x] **Refresh.** `ProfileForm` calls `router.refresh()` after a successful save.
- [x] **Verify.** Unit, end-to-end, lint, types, build.
- [x] Tick the item in `docs/plans/00-prerequisites.md`.

A route-group layout (`app/(host)/layout.tsx`) was considered. It would move every host page to a new folder, and pages must call `requireHost()` themselves anyway, because Next.js layouts don't re-run on navigation.
