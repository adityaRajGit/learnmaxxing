# Story #35 — Launch checks

Part of the [overview](../00-overview.md#goals) · Issue [#35](https://github.com/adityaRajGit/learnmaxxing/issues/35) · [Plan](../../plans/features/35-launch-checks.md)

## Intent

One last pass before the link is shared publicly. What can be checked by a computer stays checked, because it is now part of the tests.

## Every page and every game screen

`e2e/accessibility.spec.ts` opens all of them on a phone-sized screen and checks that:

- there are no WCAG 2.2 AA problems that axe can find, such as low contrast or missing labels. It can't judge text on the gradient background, so `contrast.test.ts` does that
- Tab reaches every control, and it's visible where the focus is
- nothing moves when the visitor asked for less motion

## The rest

| Check | Result |
|---|---|
| Avatars | All 512 look right at 24, 32, 48 and 96 px |
| Privacy page | Was missing the import history, the cookie for hosts, what other players see, Supabase, Vercel, Cloudflare, and what stays after an account is deleted |
| Deleting an account | Past games, rankings and reviews stay for the other players, also when the host is deleted |
| Acceptance checks in specs 02 to 05 | Ticked, except two that need the real Claude and one that needs people: making a character in under ~15 s |

## Needs the live site (owner)

- A full game on real phones over mobile data. Time how long a guest takes to make a character ([spec 05](../05-ui-style-and-avatars.md#acceptance-checks))
- The two AI checks in [spec 04](../04-ai-question-generation.md#acceptance-checks)
- A name or address on the privacy page, so people know whom to ask to delete their account
