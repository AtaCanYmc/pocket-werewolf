# Premium experience roadmap (PX track)

Status: **approved on 24 December 2026, PX-01 in progress.** Based on the [screen audit](./SCREEN_AUDIT.md) and the [creative direction](./CREATIVE_DIRECTION.md). It runs beside the milestones in [ROADMAP.md](../../ROADMAP.md) and covers presentation only. The parts built so far are in [DESIGN_SYSTEM.md](./DESIGN_SYSTEM.md).

It overlaps with one item in ROADMAP.md: "Component Decomposition" (splitting `NightPhase.tsx`, `LobbyView.tsx` and `SettingsModal.tsx`). PX does that work for the first two.

## Technical plan

### What stays untouched

Database schema, RPCs, RLS, `src/services`, `useRealtimeRoom` fetching, `GameContext` and its hooks, with one exception: showing a vote as accepted only after the database accepted it. No milestone needs a migration.

### New code

One folder, `src/stage/`:

| File | Job |
| :--- | :--- |
| `Stage.tsx` | Cloth, HUD and stage edge. Sets `data-phase` from `room.status`; CSS does the light. |
| `Puppet.tsx`, `puppetParts.ts` | Draws a player from public data only |
| `SecretCard.tsx` | Hold to look, replaces `CardFlip` |
| `Sheet.tsx` | Drawer for chat, notes, deck and rules, built on the existing `Modal` |
| `stage.css` | Tokens as CSS variables, exposed through `tailwind.config.js` |

Phase components keep their logic and get new markup. `App.tsx` keeps choosing the screen from `room.status`. No new runtime dependency; `canvas-confetti` can go in PX-05.

### Rules that keep secrets safe

1. `Puppet` receives `id`, `name`, `avatar`, `is_alive`, `is_bot`, `is_away` and `is_host`, and never the player object. TypeScript then rejects a role in a puppet, and a test checks that the drawing is the same for every role.
2. The secret is put into the page only while the card is open, and removed when it closes, when the app goes to the background and when the window loses focus. The prototype does this; a script confirmed it for holding, keyboard and loss of focus.
3. Night sounds and vibration come from one function that does not know the role.
4. No request is added to prepare an animation.

### Puppets without a database change

The database stores the avatar as text and shortens it to 10 characters in chat. The 12 existing emoji stay the stored value, and each maps to a hat and coat. The dye comes from a hash of the player's ID, so three people with the same emoji still look different. Bots all share one emoji, so theirs comes entirely from the ID. Unknown values fall back to the hash. Old clients keep showing the emoji.

### Animations and repeated updates

The app receives the whole view again every few seconds. Scenes therefore start from a change of `room.id`, `status` and `round`, never from a render, and log events are keyed by their ID, as the narrator already does. A phone that reconnects in the middle of a phase shows the final state without the animation. Buttons work from the first frame, so nothing waits for motion.

### Branches

`main` deploys to players, and half a redesign is worse than none. PRs therefore go into `feat/premium-experience`, which merges to `main` after PX-04. PX-01's defect fixes are the exception and can go to `main` directly. `main` is merged into the branch after every release.

## Assets

| Asset | Decision | Format and budget |
| :--- | :--- | :--- |
| 17 role paintings | Keep. Export at 768 px for the card and 256 px for lists. | WebP, 70 KB and 15 KB |
| Werewolf, Sorceress, KnowingMinion, BlindMinion | Improve: they have frames or a torn edge painted in. Crop, or paint again. | As above |
| `BrutalHunter`, `ParityHunter`, `Mason`, `Villager2` | No longer downloaded for offline use (PX-01). The files stay until the owner agrees to delete them. | |
| Puppet parts: 12 hats, 6 coats, 8 dyes, 4 postures | New, drawn as vectors in code | SVG, 25 KB in total, compressed |
| Card back, faction shapes, props, wolf shadow | New | SVG, 10 KB |
| Cloth, wood, light | CSS only | |
| Fonts: Rakkas, Alegreya Sans | New, both under the Open Font License; hosted with the app so it also works offline | WOFF2, Latin and Latin Extended, 90 KB |
| Sounds | New, made with the existing Web Audio code. No recordings in the first version. | No download |
| App icon, share picture, README images | New in PX-06, from the menu scene | |

Every raster file gets a line in `docs/design/ASSETS.md` with origin, license and date. The origin of the existing paintings is not recorded anywhere, and only the owner can supply it.

If a painting does not load, the card shows the role's name and text on leather. If a font does not load, Georgia and the system font take over.

## Milestones

The brief's ten milestones become seven. Sound and motion are part of each. Times are my own working time including automated checks, and rough. They do not include your reviews, tests on real phones or new paintings.

| | Milestone | Depends on | My time |
| :--- | :--- | :--- | :--- |
| PX-00 | Audit and direction | | Done |
| PX-01 | Foundation and defect fixes | Approval | 30 to 45 min |
| PX-02 | Vertical slice | PX-01 | 1 to 2 h |
| | **Your review of the slice on a phone** | PX-02 | |
| PX-03 | Menu, lobby and settings complete | Review | 45 to 90 min |
| PX-04 | All roles, day, Hunter, spectator, end | Review | 1.5 to 2.5 h |
| PX-05 | The story of the match, sharing | PX-04 | 45 to 60 min |
| PX-06 | Hardening | PX-05 | 1 to 2 h |
| Later | More puppets, seasons, TV screen | Player feedback | Not planned |

### PX-01: Foundation and defect fixes

- Tokens, fonts, `Stage`, `Puppet`, buttons and sheets, with light theme values for the stage edge and dialogs.
- Fixes for vibration at night, the gong after a peaceful night, and sound from every phone. Unused pictures removed.
- **Done when:** a test proves that puppets are independent of the role; vibration and sound are equal for all roles at night; existing tests pass; script size grows by at most 5 KB compressed.
- **Moved to PX-02:** the sheet and the secret card, which get built with the first screen that uses them.
- **Risk:** two styles side by side. Contained by the branch.

### PX-02: Vertical slice

See below.

### PX-03: Menu, lobby and settings

- Joining by link in one step, puppet choice, record, role book from the current landing page. Self-hosting moves into settings, except when no server is set up.
- All lobby functions: passwords, blocked players, saved decks, surprise deck, balance verdict, pace, bots, events, narrator.
- **Done when:** every function in today's lobby is reachable, checked against a list; a returning player opens a room with one tap; the ready or begin button is always visible at 320 x 568; LCP is at most 2.5 s in the audit's setup.
- **Risk:** the lobby has the most functions, so the most to forget.

### PX-04: Every phase and role

- The remaining night roles, day with marks, notes and chat, Hunter, Mayor, lovers, village events, spectators, ties and skipped votes, away players, and the end with its reveal and Rematch.
- **Done when:** each of the 17 roles is played through in a test; no time-limited phase needs scrolling at 360 x 740 with 10 players; anonymous votes show only the count; winners and losers get different endings.
- **Risk:** rare combinations, such as a Hunter who dies of heartbreak. `randomGames.test.ts` covers the rules but not the screens.

### PX-05: The story of the match

- Existing summary, awards, record and result card told as scenes. New share picture. Confetti removed.
- **Done when:** nothing from the current end screen is lost, and Rematch is visible without scrolling.

### PX-06: Hardening

- Visual tests for eight screens at 320, 390 and 1280 px with fixed data. Real iPhone and Android, installed PWA, screen reader, 200% text, weak connection.
- App icon, screenshots, README, `ASSETS.md`.
- **Done when:** LCP 2.5 s, CLS 0.1 and INP 200 ms are measured and met; no critical `axe-core` findings; first download at most 700 KB, against 1048 KB today; a whole game on two real phones without a defect that blocks play.
- **Needs you:** real devices.

## Testing in every milestone

- `make verify`, plus `make test-stack` and `make test-e2e` in CI. Both need Docker, which was not running during PX-00.
- `tests/e2e/twoPhones.spec.ts` finds buttons by their text. New texts mean new selectors there, but the steps and checks stay.
- Tests are changed only where a text or structure changes on purpose, and the PR says so.
- The audit's scripted games run again after each milestone and are compared with the baseline.

## Vertical slice

**Screens:** menu, lobby (players, invite, ready, bots, begin; deck and rules in a sheet with today's controls), role reveal, night as Seer, Werewolf and sleeper, dawn, voting.

**Transition:** nightfall. The lamp dims from saffron to blue over 1.2 seconds and the puppets sink; at dawn, the light returns before the headline. With reduced motion, the colors change at once.

**Sound:** one drum stroke at nightfall and one reed note at dawn, on the phone that plays the sound.

**Left out:** other night roles, day, Hunter, end and spectator. They keep today's look inside the branch.

**Judged by:**

1. A whole practice game and a two-browser game run without errors.
2. Someone who has never played says within five seconds what to do, on each screen. This needs a few real people.
3. At arm's length, a Seer's phone cannot be told from a sleeper's.
4. Six players at 320 x 568 and ten at 360 x 740 fit without scrolling in night and voting.
5. At least 8 out of 10 for identity, coherence, usability and mobile, with screenshots as evidence. If not, the design changes before PX-03.

## Risks

| Risk | Answer |
| :--- | :--- |
| The look is charming but not tense enough | The slice includes nightfall and dawn to test exactly that |
| Shadow theater is handled carelessly | Rules in the creative direction; review by someone who knows the tradition before release |
| Paintings and shadows clash | Tested in the slice; fallback is a lamplit color treatment |
| A visual cue reveals a role | Restricted `Puppet` data, one night feedback function, tests |
| The long branch drifts from `main` | Merge `main` after each release; few files outside components change |
| Old phones struggle with large gradients | Static layers; only position and opacity move; tested on a real mid-range phone |

## Decision needed

1. The direction: C, Shadow Play, or another.
2. The origin and license of the current role paintings. This does not block PX-01 or PX-02, but it does block the release.
