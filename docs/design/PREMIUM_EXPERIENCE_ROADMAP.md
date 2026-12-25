# Premium experience roadmap (PX track)

Status: **approved on 24 December 2026, PX-01 in progress.** Based on the [screen audit](./SCREEN_AUDIT.md) and the [creative direction](./CREATIVE_DIRECTION.md). It runs beside the milestones in [ROADMAP.md](../../ROADMAP.md) and covers presentation only. The parts built so far are in [DESIGN_SYSTEM.md](./DESIGN_SYSTEM.md).

It overlaps with one item in ROADMAP.md: "Component Decomposition" (splitting `NightPhase.tsx`, `LobbyView.tsx` and `SettingsModal.tsx`). PX does that work for the first two.

## Technical plan

### What stays untouched

Database schema, RPCs, RLS, `src/services`, `useRealtimeRoom` fetching, `GameContext` and its hooks, with one exception: showing a vote as accepted only after the database accepted it. No milestone needs a migration.

### New code

One folder, `src/woodcut/`:

| File | Job |
| :--- | :--- |
| `Page.tsx` | Content and actions of a screen. Sets `data-phase` from `room.status`; CSS does day and night. |
| `Head.tsx`, `headParts.ts` | Draws a player from public data only |
| `SecretPage.tsx` | Turn to look, replaces `CardFlip` (PX-02) |
| `RoleCut.tsx` | The woodcut of each role |
| `Sheet.tsx` | Page for chat, notes, deck and rules, built on the existing `Modal` (PX-02) |
| `woodcut.css` | Fonts, colors as CSS variables, and the few shared styles |

Phase components keep their logic and get new markup. `App.tsx` keeps choosing the screen from `room.status`. No new runtime dependency.

### Rules that keep secrets safe

1. `Head` receives the ID, the avatar and whether the player is alive, and never the player object. TypeScript then rejects a role in a head, and a test checks that the drawing is the same for every role.
2. The secret is put into the page only while the page is turned, and removed when it is turned back, when the app goes to the background and when the window loses focus.
3. Night sounds and vibration come from one function that does not know the role.
4. No request is added to prepare an animation.

### Heads without a database change

The database stores the avatar as text and shortens it to 10 characters in chat. The 12 existing emoji stay the stored value, and each maps to a headwear. The cut pattern and the face come from a hash of the player's ID, so three people with the same emoji still look different. Bots all share one emoji, so theirs comes entirely from the ID. Unknown values fall back to the hash. Old clients keep showing the emoji.

### Animations and repeated updates

The app receives the whole view again every few seconds. Scenes therefore start from a change of `room.id`, `status` and `round`, never from a render, and log events are keyed by their ID, as the narrator already does. A phone that reconnects in the middle of a phase shows the final state without the animation. Buttons work from the first frame, so nothing waits for motion.

### Branches

`main` deploys to players, and half a redesign is worse than none. PRs therefore go into `feat/premium-experience`, which merges to `main` after PX-04. PX-01's defect fixes are the exception and can go to `main` directly. `main` is merged into the branch after every release.

## Assets

| Asset | Decision | Format and budget |
| :--- | :--- | :--- |
| 17 role paintings | Replace with woodcuts, then remove from the app | |
| 17 role woodcuts | New, drawn as vectors in code. Seer, Werewolf, Doctor and Villager in PX-02, because the practice game needs them; the others in PX-04. | SVG, 2 KB each, compressed |
| `BrutalHunter`, `ParityHunter`, `Mason`, `Villager2` | No longer downloaded for offline use (PX-01). The files stay until the owner agrees to delete them. | |
| Heads: 12 kinds of headwear, 6 cut patterns, 5 faces | New, drawn as vectors in code (PX-01) | 2 KB, compressed |
| Closed page, faction shapes, wolf and sun | New | SVG, 10 KB |
| Fonts: Grenze Gotisch, Atkinson Hyperlegible | New, both under the Open Font License; hosted with the app so it also works offline | WOFF2, Latin and Latin Extended, 66 KB |
| Sounds | New, made with the existing Web Audio code. No recordings in the first version. | No download |
| App icon, share picture, README images | New in PX-06, from the menu scene | |

Every raster file gets a line in `docs/design/ASSETS.md` with origin, license and date. The origin of the existing paintings is not recorded anywhere, so they have to be out of the app, or explained by the owner, before the release.

If a font does not load, Georgia and the system font take over.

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
| Later | More heads, seasons | Player feedback | Not planned |

### PX-01: Foundation and defect fixes

- Colors, fonts, `Page`, `Head`, lines and buttons.
- Fixes for vibration at night, the gong after a peaceful night, and sound from every phone. Unused pictures removed.
- **Done when:** a test proves that heads are independent of the role; vibration and sound are equal for all roles at night; existing tests pass; script size grows by at most 5 KB compressed.
- **Moved to PX-02:** the sheet and the secret page, which get built with the first screen that uses them.
- **Risk:** two styles side by side. Contained by the branch.

### PX-02: Vertical slice

Built; the review on a phone is open. See below for its scope. The lobby pages of PX-03 were part of it.

### PX-03: Menu, lobby and settings

- Joining by link in one step, head choice, record, role book from the current landing page. Self-hosting moves into settings, except when no server is set up.
- All lobby functions: passwords, blocked players, saved decks, surprise deck, balance verdict, pace, bots, events, narrator.
- **Done when:** every function in today's lobby is reachable, checked against a list; a returning player opens a room with one tap; the ready or begin button is always visible at 320 x 568; LCP is at most 2.5 s in the audit's setup.
- **Risk:** the lobby has the most functions, so the most to forget.

### PX-04: Every phase and role

The pages for the day, the Hunter, the end and spectators are built, and all 18 role pictures are drawn. `tests/e2e/everyRole.spec.ts` plays each role.

- The remaining night roles, day with marks, notes and chat, Hunter, Mayor, lovers, village events, spectators, ties and skipped votes, away players, and the end with its reveal and Rematch.
- **Done when:** each of the 18 roles is played through in a test; no time-limited phase needs scrolling at 360 x 740 with 10 players; anonymous votes show only the count; winners and losers get different endings.
- **Risk:** rare combinations, such as a Hunter who dies of heartbreak. `randomGames.test.ts` covers the rules but not the screens.

### PX-05: The story of the match

The picture to share, all dialogs, the app icon, `og.jpg` and the pictures in the README are done.

- Existing summary, awards, record and result card told as scenes. New share picture. Confetti removed.
- **Done when:** nothing from the current end screen is lost, and Rematch is visible without scrolling.

### PX-06: Hardening

Done: the pictures of eight pages, `axe-core` with real colors, and text at 200%. LCP was 1.9 to 2.1 s, CLS 0.007 and the first page 228 KB, measured on the live site on 25 December 2026 with 1.6 Mbit/s, 150 ms latency and 4x CPU slowdown. The slowest of 23 taps on seven pages took 128 ms with 4x CPU slowdown, in desktop Chromium with fixed data. Choosing a player at night was not measured. On a weak connection a lost vote, night action or phase change is sent again by itself, and a chat message that could not be sent stays in the field (`tests/e2e/weakConnection.spec.ts`). Still open: real phones and a screen reader.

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

**Pictures:** the wolf and sun for the menu, and the woodcuts of the Seer, Werewolf, Doctor and Villager.

**Transition:** nightfall. The page is inverted in one hard cut, line by line from the top within half a second; at dawn the same in reverse. With reduced motion, at once.

**Sound:** one low wood knock at nightfall and two high ones at dawn, on the phone that plays the sound.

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
| 17 role pictures of uneven quality | Four first, reviewed by the owner, before the rest |
| Old paintings and new woodcuts side by side | Contained by the branch until all are replaced |
| A visual cue reveals a role | Restricted `Head` data, no color for a choice at night, one night feedback function, tests |
| The long branch drifts from `main` | Merge `main` after each release; few files outside components change |

## Still open

The origin and license of the current role paintings, unless all 17 are replaced before the release.
