# Story #34 — CAPTCHA on sign-in and guest join

Part of [Data model and security → Roles and auth](../01-data-model-and-security.md#roles-and-auth) · Issue [#34](https://github.com/adityaRajGit/learnmaxxing/issues/34) · [Plan](../../plans/features/34-captcha.md)

## Intent

Anyone can sign up or join as a guest, so bots and throwaway accounts need to be kept out without bothering people.

## How it works

- Cloudflare Turnstile runs on the sign-in form and on the join screen of someone without a session. Supabase checks its result before sending an email or making a guest.
- It starts when the page opens, so it is usually done before the form is sent. If not, the form waits for it.
- Most people never see it. If Cloudflare isn't sure, a small box appears in the form.
- Entering the 6-digit code needs no check, but asking for a new code does.

If the check can't run, for example because of an ad blocker, the form says: "Couldn't check that you're not a bot. Turn off your ad blocker for this site, or try another browser." Trying again starts it again.

## Settings

| Where | What |
|---|---|
| The app, and Vercel's environment variables | `NEXT_PUBLIC_TURNSTILE_SITE_KEY`, which is public |
| Supabase → Authentication → Attack Protection | the secret key, and nowhere else |

Without the site key the check is off, as in local development and tests. **Deploy the site with its site key first, and turn it on in Supabase after that.** The other way round, nobody can sign in meanwhile.

## Out of scope

Checking people who already have a session, and limits on how often someone can try, which Supabase has.
