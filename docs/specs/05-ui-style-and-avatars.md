# 05 — UI style & avatars

Status: **approved** · 2026-12-14 · Part of [overview](00-overview.md)

## Intent

The app should feel like a **game night**, not homework: bold, colourful, and fun on a phone. Every player, guests included, shows up as their own **custom character**.

Reference mockups (from the design session): `.superpowers/brainstorm/*/content/visual-style.html` (option A) and `avatars.html` (option B).

## Approaches considered

| Decision | Picked | Rejected |
|---|---|---|
| Visual style | **Playful game-show everywhere** | Calm study app (less exciting in the game); dark competitive (hard to read in daylight; heavy for editor screens); mixing styles |
| Avatars | **Build-your-own character** (colour × face × hat) | Emoji animals (fast but generic); initials on colour (least playful) |
| Avatar source | **Preset parts only** | Photo uploads: moderating strangers' photos, extra storage, privacy for guests |

## Visual style

> Since 2027-01-02 the look is the [Sticker Book](features/68-sticker-book.md). The palette, typography and layout below are the first version, kept for history. Icons, motion with `prefers-reduced-motion`, and everything about avatars still apply.

**Original look:** don't mimic any existing quiz app's branding, colours, or answer shapes.

### Palette
| Role | Colour | Notes |
|---|---|---|
| Background (game screens) | gradient `#3a1f7a → #1d1147` | deep indigo |
| Primary action / timer | `#ffd23f` | dark text `#1d1147` on it |
| Answer A | `#ff5d73` coral | white text |
| Answer B | `#12b5a5` teal | white text |
| Answer C | `#f59e0b` amber | **dark** text (white fails contrast) |
| Answer D | `#7c5cff` violet | white text |
| Surfaces | white cards, radius 14–16 px | used for question text and all forms |

- Each answer always keeps its colour **and** its letter badge (A–D). Colour is never the only signal (colour-blind safe). Builder verifies WCAG AA contrast for every text/background pair.
- **Dashboard, set editor, review:** the same indigo background and accent, but content sits on white rounded cards so forms and long lists stay readable.

### Typography
- A free, rounded, chunky sans (e.g. from Google Fonts) at heavy weights (800–900) for headings, codes, timers, and scores; regular weight for body text and forms. Builder picks the font.

### Icons
- **One open-source icon set** with a rounded, filled (or duotone) style, used everywhere (e.g. Phosphor). No mixing of sets.
- **Topic icons:** each topic has an icon picked from a preset list of ~40 subject icons (flask for Chemistry, atom for Physics, calculator for Maths…). Default: a generic book.

### Layout and motion
- **Mobile first.** Answer tiles in a 2×2 grid with tap targets ≥ 56 px tall. Keys 1–4 still work on desktop.
- **Motion:** a press bounce on tiles; at the reveal, the correct tile grows and the wrong ones fade; standings rows slide when ranks change; a podium rise and confetti at the end.
- `prefers-reduced-motion` → no bounce, slides, or confetti; instant state changes.
- Sound is optional and left to the builder. If added: **muted by default**, one tap to unmute.

## Avatars: build-your-own character

### Parts
| Layer | Options | Examples |
|---|---|---|
| Body colour | 8 | the 4 answer colours + blue, green, pink, slate |
| Face | 8 | happy, cool shades, glasses, wink, cyclops, sleepy, surprised, determined |
| Hat / accessory | 8 (incl. **none**) | crown, cap, top hat, antenna, bow, headphones, grad cap |

8 × 8 × 8 = **512 combinations**. All part art is **original SVG drawn for this project** (no third-party character art), on one shared style: same stroke width, palette, and proportions.

### Code format
- Avatar code: `"{colour}-{face}-{hat}"`, each 0–7, e.g. `"0-1-0"`. Validated server-side (3 integers, 0–7).
- One React component renders any code at any size: `<Avatar code="0-1-0" size={32} />`. It must stay recognisable at **24 px** (live standings on mobile). If the hat clutters at that size, it may be simplified there.
- Alt text = the player's nickname.

### Picking
- **Join step** (before the nickname box): a large preview, three rows (**Colour**, **Face**, **Hat**) of tappable options, and a **🎲 Random** button.
- First visit: a random code is pre-selected, so a player can skip straight to the nickname.
- **Lobby:** every player can still change their avatar and nickname until Start. After Start they are fixed for that game.

### Persistence
- Stored in the Supabase user's `user_metadata` (`avatar`, `last_nickname`). This works the same for **guests (anonymous sessions) and signed-in users**, and pre-fills the next join.
- Each game snapshots it into `game_players.avatar` at join, so past rankings and reviews keep showing the avatar used in that game.
- Duplicate avatars in one game are allowed; nicknames tell players apart.

### Where avatars appear
Lobby list · "who answered" row (✓ badge on the avatar) · live standings · reveal standings · podium (large) · final table · review group results · dashboard recent-games winner.

## Acceptance checks

- [ ] (Not timed yet, try it in the game on real phones.) A guest can join with the random avatar in one tap, or customise it in under ~15 s.
- [x] The same browser joining a second game has its avatar and nickname pre-filled.
- [x] All 512 combinations render correctly at 24, 32, 48, and 96 px.
- [x] Changing an avatar in the lobby updates it on every screen within ~1 s. After Start it can't be changed.
- [x] An invalid avatar code (e.g. `"9-0-0"`) is rejected by the API.
- [x] Every answer colour/text pair passes WCAG AA; answers are identifiable without colour (letters).
- [x] With reduced motion on, no animations play.

## Left to the builder

Exact font, icon set choice (rounded/filled style), part artwork details, animation timing, optional sounds, the topic icon list.
