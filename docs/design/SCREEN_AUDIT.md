# Screen audit (PX-00)

State of the game before the premium redesign, measured on 24 December 2026 at commit `abda1ab` (v2.17.0 plus Cupid).

## How this was measured

- A production build ran against the real `supabase/schema.sql` in PGlite, behind a small local stand-in for Supabase sign-in and RPC calls. The live project was not touched.
- Playwright (Chromium) played two whole games: a practice game with five bots, and a One Night game with three browsers (390 px English, 1280 px English, 320 px German) and bots. Neither had a page error.
- A 16-player Turkish room was opened at 360 px for the lobby and the first night.
- Loading was measured three times with 1.6 Mbit/s, 150 ms latency and 4x CPU slowdown.

Not covered: Supabase Realtime (the stand-in has none, so the app polled), iOS Safari, Android phones, the installed PWA, and the Hunter, spectator, Witch and Cupid screens in a browser. Those four were read in the source only.

Screenshots: [home to night](./baseline/01-home-lobby-reveal-night.webp), [dawn to end, large lobby](./baseline/02-dawn-day-vote-end-large-lobby.webp), [320 px German and 16 players](./baseline/03-german-320-and-16-players.webp).

## Measurements

| Screen (390 x 844 unless noted) | Height in screens | Text under 12 px | Notes |
| :--- | ---: | ---: | :--- |
| Home | 4.75 | 1 of 76 | Play controls first, then the role list and marketing sections |
| Lobby, host | 2.70 | 53 of 146 | 58 buttons, 45 of them smaller than 44 px |
| Lobby, 16 players, 360 px | 4.79 | 83 of 207 | 75 buttons |
| Role reveal | 1.10 | 3 of 20 | |
| Night, Seer | 1.55 | 5 of 28 | First target 467 px from the top |
| Night, 16 players, 360 px | 3.18 | 8 of 62 | Host's button 2121 px down |
| Day | 1.89 | 19 of 56 | Host's button 1365 px down |
| Voting | 1.43 | 16 of 38 | Host's button below the fold |
| End | 3.07 | 18 of 59 | Rematch comes after every other section |

Reveal, night, day and end come from the practice game, whose tutorial tip adds about 100 to 180 px.

| First load | Result | Target |
| :--- | ---: | ---: |
| LCP, throttled | 4.1 s | 2.5 s |
| CLS, throttled | 0.11 | 0.1 |
| Transferred | 1048 KB, of which images 771 KB | |
| Script, compressed | 191 KB | No growth |
| Service worker precache | 4.9 MB | |

INP was not measured.

## Design problems, by impact

### 1. Every phase is the same screen

Lobby, night, dawn, day, voting and the end all consist of a centered heading in a rounded box, followed by a stack of rounded boxes. The only things that change are an icon, an accent color and the text. The exact pair `bg-surface border border-surface-border` (or its lighter variant) appears 128 times in the components, and `rounded-xl` or `rounded-2xl` 212 times. The style sheet calls its own palette "Sterile Minimalist Slate/Zinc Flat UI" (`src/index.css`).

### 2. The website shell never leaves

`src/App.tsx` shows the header and footer in every phase. During a night a player sees the brand name cut to "POCKET W…" (just "W." at 320 px in German), a language menu, a guide, sound, settings and a red exit button before anything about the game. Dawn ends with "Source code, Watch the trailer, Report a bug".

### 3. Players have no presence

A social deduction game is about faces. Here a player is a 36 px emoji in a table row, there are 12 emoji to choose from, and every bot is 🤖. Two people can pick the same emoji: in the test room all three humans were 🦇. The day, night and voting lists look nearly identical.

### 4. The best asset is hidden

The role paintings are good and mostly consistent. The role card shows its painting at 112 px, with the same painting again as a 28 px icon. The most dramatic moment in the game is a small picture in a box.

### 5. Key actions are far away

See the button positions above. Time-limited phases need scrolling, and the end screen puts Rematch below about three screens of statistics.

### 6. Big moments have no staging

Dawn announces a death with a 48 px skull icon. A villager who loses to the werewolves still gets confetti and the victory fanfare (`GameOverPhase.tsx`, `useRealtimeRoom.ts`).

### 7. Styling is scattered

Components use 1770 raw Tailwind color classes in 201 variants, against 459 uses of the project's own tokens. A few classes do nothing: `shadow-blood-glow`, `shadow-mystic-glow` and the `xs:` breakpoint are not defined in `tailwind.config.js`.

## Defects found along the way

These are independent of the redesign's look, and the plan fixes each one in the milestone named.

| Defect | Evidence | Milestone |
| :--- | :--- | :--- |
| The role is in the page before the card is turned: name, description and picture, without `aria-hidden`. A screen reader can read it aloud. | `CardFlip.tsx`; confirmed in the browser for all three players | PX-02 |
| The card is a `div` with a click handler, so it cannot be turned with the keyboard. | `CardFlip.tsx` | PX-02 |
| A turned card stays open when the phone is locked or the app is in the background. | `CardFlip.tsx` keeps `isFlipped` with no visibility handling | PX-02 |
| The role's name and picture stay on screen all night, readable from the next chair. | `NightPhase.tsx`, role badge | PX-02 |
| Night choices vibrate, but the puzzle for sleeping players does not. At a quiet table, a buzz tells who has a night role. | `NightPhase.tsx` calls `haptics`; `DreamMathMinigame.tsx` only plays a click | PX-01 |
| The death gong also sounds after a peaceful night. | `playChanges()` reacts to every `night_result`, and the database logs a peaceful night with that type | PX-01 |
| All phones play the same bell, gong or fanfare, slightly apart. | `playChanges()` runs on every phone | PX-01 |
| A vote is marked as cast before the database accepts it. If it is refused, the mark stays until the next refresh; night actions do roll back. | `handleVote()` in `usePhaseActions.ts` | PX-02 |
| Four pictures that no role uses are downloaded by every player: `BrutalHunter`, `ParityHunter` (both identical to `Hunter`), `Mason` and `Villager2`, 443 KB in total. | File hashes, `roles.ts`, precache settings in `vite.config.js` | PX-01 |
| The origin and license of the role art are not recorded. | No mention in the docs or `LICENSE` | PX-01, needs the owner |

## What to keep

- Phase timer logic, reconnect handling, updates that wait for the end of a game, code splitting and lazy languages.
- `get_player_view()` as the only source of game data.
- The puzzle for sleeping players. It gives everyone a reason to tap at night, which hides who has a role.
- The narrator, which reads only public events, and the fact that one phone per room is enough for it.
- Tutorial tips, deck balance verdict, awards, match summary, result card and personal record.
- `axe-core` tests, reduced motion rule, safe areas and light theme contrast work.
- The role paintings.

## Baseline score

Scored by the design reviewer who wrote this audit, against the brief's quality gates. No players were asked.

| Category | Weight | Score | Reason |
| :--- | ---: | ---: | :--- |
| Game identity | 20% | 3 | Without the logo and the paintings it could be any dark dashboard |
| Art direction and originality | 15% | 5 | Good paintings in a familiar dark fantasy style, used small |
| Visual coherence | 15% | 5 | Consistent, but emoji, line icons and paintings do not belong together |
| Gameplay usability | 15% | 6 | Clear texts; actions too far down |
| Atmosphere | 10% | 3 | One picture on the home screen |
| Mobile | 10% | 5 | Nothing overflows, but text and targets are small and pages long |
| Motion and feedback | 5% | 3 | Fades and one card flip |
| Accessibility | 5% | 7 | Tested and labeled; the role card is the exception |
| Performance | 5% | 5 | Small scripts, heavy images, LCP over target |
| **Weighted** | | **4.6** | |
