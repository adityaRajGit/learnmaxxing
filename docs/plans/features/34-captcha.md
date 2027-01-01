# Story #34 — Plan

[Spec](../../specs/features/34-captcha.md). Builds on #13 (join screen).

- [x] **Check.** `lib/auth/captcha.ts` loads Turnstile and hands each form a new token for each try. `components/CaptchaBox.tsx` is its place on the page. Unit tests with a fake Turnstile.
- [x] **Forms.** `LoginForm` and `JoinForm`.
- [x] **Verify.** Unit, database, end-to-end, lint, types and build, without a key. By hand, both forms with Cloudflare's own test keys, one that always passes and one that always blocks.
- [ ] **Owner.** Make the Turnstile widget, add the site key to Vercel, deploy, then turn it on in Supabase, and try both forms on the live site.

To see it locally, put Cloudflare's test key that always passes in `.env.local` and restart: `NEXT_PUBLIC_TURNSTILE_SITE_KEY=1x00000000000000000000AA`.
