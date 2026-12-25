# Playtest Report — Initial Black-Box Mobile & First-Time Player Run

> **Disclaimer:** Scores and UX observations below are AI playtest evaluations from controlled local runs, **not** measured human user satisfaction. Verified bugs, subjective AI assessments, and hypotheses requiring real human testing are separated explicitly.

## Run Metadata

- **Date:** `2026-12-26`
- **Tested Commit SHA:** `a9767b7` (`fix/measure-production-only`)
- **Environment:** `npm run dev:local` (`http://localhost:5174`, PGlite in-memory, PostHog disabled via `import.meta.env.PROD === false`)
- **Persona(s):** `First-Time Player` (isolated zero-code browser subagent) + `Design Critic` (multimodal screenshot inspection)
- **Device & Viewport:** Mobile Portrait `390x844` (Chromium)
- **Scenarios Executed:** First Impression, First-Time Onboarding, Room Creation, Bot Game, Role Comprehension, Night Actions (Decoy Math), Dawn, Day Discussion, Ghost Experience, Voting, Game Over, Rematch, Mobile Responsiveness
- **Trace Path:** `test-results/playtest/initial-mobile/trace.zip`
- **Screenshots Directory:** `test-results/playtest/initial-mobile/screenshots/` (plus browser subagent final screenshot)
- **Audio Verification:** **Not verified** (headless/visual run — narrator voice, Web Audio wood/skin sound effects, and timing require human or audio-capture verification).

## Telemetry Summary

| Metric | Playwright Telemetry Run (`initial-mobile`) | Isolated Browser Subagent Run (`390x844`) |
| :--- | :--- | :--- |
| Home to Lobby | `2.79s` (target `<30s`) | Reached cleanly after switching language TR to EN |
| Full game completed | No (runner looped on `Pass` in Night) | **Yes** (Home to Game Over + Rematch) |
| Console errors | `0` | `0` observed |
| Page errors | `0` | `0` observed |
| Failed network requests | `0` | `0` observed |
| Horizontal overflow (Home/Lobby/Reveal) | `0` (`390/390` px) | `1` (Chat emoji bar 8th emoji clipped right) |
| Sub-44px interactive targets (Home/Lobby/Reveal) | `0` | None reported on primary CTAs |

## Action Timeline (Full Game — Isolated First-Time Player)

| Step | Phase / Screen | Action | Notes |
| :--- | :--- | :--- | :--- |
| 1 | Home | Cold load at `http://localhost:5174` (`390x844`) | Loaded in Turkish with English `<title>`; switched to English in Settings |
| 2 | Home | Entered name `Alex`, clicked `Create room` | Clear primary CTA; avatar icon lacked edit affordance |
| 3 | Lobby | Explored `Roles (4)` & `House rules`, clicked `Fill 5 seats with bots`, clicked `Start game` | 6 players total; noticed `"1 players, 1 ready"` pluralization bug |
| 4 | Role Reveal | Tapped `Tap to reveal` (dealt **Blind Minion**), clicked `Start night` | `Start night` was already enabled before reveal; `"Tap to hide"` clipped at bottom |
| 5 | Night 1 | Solved decoy math puzzle (`50 + 53 = 103`), clicked `Bring dawn` | Bot avatars next to math answers looked like player targeting |
| 6 | Dawn 1 | Saw `Alex` slain by Werewolves, clicked `Start day discussion` | Clear dawn reveal |
| 7 | Day 1 | Opened `Town Square Chat` (Ghost), read bot messages, clicked `Start the vote` | 8th emoji (`😱`) overflowed right; Ghost suspect prompt felt ambiguous |
| 8 | Voting 1 | Observed `5 of 5 have voted` (Hana 3, Dara 1, Nico 1), clicked `Tally votes` | Vote buttons properly disabled for dead player |
| 9 | Game Over | Reviewed `The village wins`, `Who was who`, `Awards`, `What Happened`, `Share the result` | Satisfying summary; candle icon spacing in Awards slightly tall |
| 10 | Rematch | Clicked `Rematch` | Started fresh game directly into Role Reveal (separate `Lobby` button returns to lobby) |

## Findings

### P0 — Blocking
None observed. No crashes, white screens, console/page errors, or secret leaks occurred.

### P1 — Major

- **[P1] Role card `"Tap to hide"` text clipped on `390x844` mobile** — *Category:* `Verified Bug` | *Confidence:* `High`
  - **Evidence:** Observed during isolated `390x844` browser run after revealing **Blind Minion** on Role Reveal.
  - **Reproduction Steps:** Open on `390x844` viewport, start a 6-player game, tap `Tap to reveal` on Role Reveal.
  - **Expected Behavior:** Full role card and `"Tap to hide"` cue sit cleanly above the bottom host action bar.
  - **Actual Behavior:** `"Tap to hide"` at the bottom of the card is vertically clipped/cut in half by the bottom bar (`"You can start the night once everyone has seen their role."` + `Start night`).
  - **Impact:** Degrades perceived craft on the most secretive, tactile screen of the game on standard iPhone/Android portrait viewports.
  - **Suggested Fix:** Add bottom padding/scroll clearance above the sticky host footer or tighten vertical card spacing on `<850px` height viewports.

- **[P1] Host can tap `Start night` before revealing their own role** — *Category:* `Verified Bug` | *Confidence:* `High`
  - **Evidence:** `test-results/playtest/initial-mobile/screenshots/04-role-reveal.png` and isolated browser run.
  - **Reproduction Steps:** Start a game as host; on Role Reveal, do not tap `Tap to reveal`.
  - **Expected Behavior:** `Start night` is disabled (or prompts confirmation) until the host has viewed their own role at least once.
  - **Actual Behavior:** `Start night` is immediately enabled while the host's card still shows `? Tap to reveal`.
  - **Impact:** An impatient or first-time host can accidentally advance into Night 1 without knowing their own role.
  - **Suggested Fix:** Gate `Start night` on the host having revealed their role once (or show a brief inline reminder).

### P2 — Improvement

- **[P2] English pluralization bug (`"1 players"`) in Lobby and Roles** — *Category:* `Verified Bug` | *Confidence:* `High`
  - **Evidence:** `test-results/playtest/initial-mobile/screenshots/02-lobby-initial.png` (`"1 players, 1 ready"` and `"4 roles, 1 players"`).
  - **Reproduction Steps:** Switch to English, create a room with 1 player, view Lobby and Roles count.
  - **Expected Behavior:** `"1 player, 1 ready"` and `"4 roles, 1 player"`.
  - **Actual Behavior:** Plural `"players"` is used for count `1`.
  - **Impact:** Immediately noticeable polish flaw on the second screen of the app.
  - **Suggested Fix:** Add singular/plural handling for `1 player` vs `N players` in English locale strings.

- **[P2] Night decoy math buttons reuse player avatars, resembling player targeting** — *Category:* `Subjective AI Assessment` | *Confidence:* `High`
  - **Evidence:** Isolated First-Time Player run on Night 1 (`50 + 53?` answers `104`, `93`, `100`, `113`, `103` displayed next to the 5 bot avatars).
  - **Reproduction Steps:** Play as a non-waking role (e.g., Blind Minion or Villager) on Night 1.
  - **Expected Behavior:** Decoy task clearly reads as a personal focus/decoy puzzle so players do not think they are voting or targeting a player at night.
  - **Actual Behavior:** Bot avatars next to each math option made a first-time player momentarily think they were selecting a player.
  - **Impact:** Causes brief confusion on Night 1 for non-waking roles.
  - **Suggested Fix:** Replace player avatars on math decoy buttons with neutral woodcut/number styling (or clarify the decoy framing).

- **[P2] Chat quick-reaction emoji bar overflows horizontally on `390x844`** — *Category:* `Verified Bug` | *Confidence:* `High`
  - **Evidence:** Isolated `390x844` run in Town Square Chat: 8th emoji (`😱`) clipped offscreen right with no scroll indicator.
  - **Reproduction Steps:** Open Town Square Chat on `390x844` portrait viewport.
  - **Expected Behavior:** All 8 quick-reaction emojis fit cleanly (grid/wrap) or show a clear scroll affordance.
  - **Actual Behavior:** 8th emoji overflows off the right edge.
  - **Impact:** Minor mobile layout break and hidden reaction option.
  - **Suggested Fix:** Use a 2×4 wrap or slightly tighter horizontal padding so all 8 fit within `390px` while keeping 44px tap targets.

- **[P2] Lobby expandable/modal rows lack chevron affordances** — *Category:* `Subjective AI Assessment` | *Confidence:* `High`
  - **Evidence:** `test-results/playtest/initial-mobile/screenshots/02-lobby-initial.png` and `03-lobby-with-bots.png` (`Someone without a phone?`, `Roles (4)`, `House rules`).
  - **Reproduction Steps:** Open Lobby as host.
  - **Expected Behavior:** Tappable configuration rows visually signal interactivity (e.g., right chevron/caret).
  - **Actual Behavior:** Rows sit between heavy horizontal rules with no chevron, looking like static section headers.
  - **Impact:** First-time hosts may miss deck, scenario, house rules, and shared-phone options.
  - **Suggested Fix:** Add a subtle woodcut chevron (`›`) on the right side of tappable lobby rows.

- **[P2] Ghost suspect-naming prompt reads like an alive-player action** — *Category:* `Subjective AI Assessment` | *Confidence:* `Medium`
  - **Evidence:** Isolated First-Time Player run on Day 1 & Voting 1 after dying on Night 1.
  - **Reproduction Steps:** Die on Night 1; observe Day 1 Discussion and Voting 1.
  - **Expected Behavior:** Dead players immediately understand that `Name your suspect` is a private ghost minigame invisible to living players.
  - **Actual Behavior:** First-time player perceived `"Who is lying? Tap a name..."` and active `Name your suspect` during Voting as an inconsistent alive-player control.
  - **Impact:** Reduces clarity of the Ghost Experience feature.
  - **Suggested Fix:** Prefix ghost controls with a clear label (e.g., `"Ghost guess — hidden from the living"`).

- **[P2] House Rules `On`/`Off` status wraps onto a new line on `390x844`** — *Category:* `Verified Bug` | *Confidence:* `High`
  - **Evidence:** Isolated `390x844` run in House Rules modal (`Doctor Self-Protect`, `Quiet First Night`).
  - **Reproduction Steps:** Open House Rules on `390x844` viewport.
  - **Expected Behavior:** Toggle state stays aligned in the right column beside the rule title.
  - **Actual Behavior:** `On`/`Off` wraps underneath long rule descriptions.
  - **Impact:** Harder to scan active rules quickly on mobile.
  - **Suggested Fix:** Use `flex-nowrap` / `shrink-0` on the right-hand toggle column.

### P3 — Polish

- **[P3] Avatar selector on Home lacks tap/edit affordance** — *Category:* `Subjective AI Assessment` | *Confidence:* `Medium`
  - **Evidence:** `test-results/playtest/initial-mobile/screenshots/01-home-initial.png`.
  - **Suggested Fix:** Add a subtle frame or small edit cue around the woodcut avatar portrait.
- **[P3] `Ready-made evenings` vs `Ready-made decks` naming overlap in Roles** — *Category:* `Subjective AI Assessment` | *Confidence:* `Medium`
  - **Evidence:** Isolated First-Time Player run in Roles modal.
  - **Suggested Fix:** Differentiate labels clearly (e.g., `Scenarios (deck + rules)` vs `Quick decks`).
- **[P3] Awards candle icon occupies its own row on Game Over (`390x844`)** — *Category:* `Subjective AI Assessment` | *Confidence:* `Medium`
  - **Evidence:** Isolated `390x844` run on Game Over screen.
  - **Suggested Fix:** Align icon inline with the award title/winner row.
- **[P3] English `<title>` paired with Turkish default UI on cold load** — *Category:* `Subjective AI Assessment` | *Confidence:* `Low`
  - **Evidence:** Isolated browser run (Turkish is the intentional default locale per `AGENTS.md`).
  - **Suggested Fix:** Consider adding a compact language switcher directly on the Home footer or matching `<title>` to active locale.

## Premium Game Experience & Visual Review

- **First Impression & Woodcut Almanac Identity:** Strong and distinctive. Inspected screenshots (`01-home-initial.png`, `02-lobby-initial.png`, `03-lobby-with-bots.png`, `04-role-reveal.png`) show crisp blackletter display headings, high-contrast ink borders, custom woodcut illustrations (red moon over pine village, woodcut portraits, hatched `?` card back), and zero generic SaaS/card-shadow clutter.
- **Visual Hierarchy & Typography:** Home and Lobby hierarchy are clean and scannable; primary CTAs (`Create room`, `Start game`, `Start night`) are unmistakable and meet `44px+` touch-target standards (`0` sub-44px targets measured on Home/Lobby/Reveal).
- **Role Card & Phase Transitions:** Warm sage parchment (Lobby/Day/Dawn/Game Over) vs deep charcoal (Home/Role Reveal/Night) reinforces the day-night cycle effectively. Fixing the `390x844` Role Reveal bottom clipping will elevate the card reveal moment.
- **Game Over Satisfaction:** `Who was who` with red cross-outs, `First to fall` award, match replay log, and generated `Share the result` woodcut image deliver a memorable ending even after a 1-round loss.
- **Audio:** **Unverified** in this run. Narrator voice pacing and procedural wood/skin sound effects must be evaluated by humans on physical phones.

## Rubric Scores (AI Heuristic — Single Run)

| Category | Score (1–5) | Basis |
| :--- | :---: | :--- |
| Onboarding | 4 | Home-to-lobby in `2.79s`, clear pitch; minor friction from TR default for EN user & static-looking lobby rows |
| Usability | 4 | Zero sub-44px targets on core screens; docked for `Start night` before reveal and chat emoji overflow |
| Game clarity | 3.5 | Core phases clear; docked for decoy math avatars and ghost suspect framing |
| Visual quality | 4.5 | Cohesive Woodcut Almanac craft; docked for Role Reveal bottom clipping and House Rules wrapping |
| Game feel | 4 | Strong day/night palette shift and Game Over summary; audio unverified |
| Performance | 5 | Instant local loads (`2.79s` Home-to-Lobby), zero lag, zero failed requests |
| Accessibility | 4 | Clean headings, zero sub-44px targets on audited screens; screen-reader & 200% text run still needed |
| Reliability | 5 | Zero console errors, zero page errors, zero network errors, clean rematch |
| Multiplayer experience | 3.5 | Single-human + 5 bots ran smoothly; multi-phone human sync not yet tested in this run |
| Replay motivation | 4.5 | Strong Game Over summary, badges, and one-tap Rematch |

## Hypotheses Requiring Real Human Testing

1. **Audio & table atmosphere:** Do the procedural wood/skin sounds and narrator voice create real tension in a noisy living room or cafe?
2. **Physical phone ergonomics:** Do real players on iPhone Safari and Android Chrome accidentally tap `Start night` or struggle with `Tap to reveal` privacy when sitting elbow-to-elbow?
3. **Social deduction pacing:** Do first-time human groups understand `Blind Minion` and `Ghost` guesses without asking the host?
4. **Rematch vs Lobby expectation:** After Game Over, do hosts expect `Rematch` to deal immediately (current behavior) or return to Lobby to swap players/rules?

## Prioritized Improvement List

1. **[P1]** Fix vertical clipping of `"Tap to hide"` on Role Reveal at `390x844` mobile height.
2. **[P1]** Disable or confirm `Start night` until the host has tapped `Tap to reveal` at least once.
3. **[P2]** Fix English singular/plural grammar (`"1 player"` instead of `"1 players"`).
4. **[P2]** Remove player avatars from Night decoy math buttons so they do not resemble player targeting.
5. **[P2]** Fix horizontal overflow of the 8th emoji in Town Square Chat on `390x844`.
6. **[P2]** Add right chevrons to tappable Lobby rows (`Someone without a phone?`, `Roles`, `House rules`).
7. **[P2]** Clarify Ghost suspect-naming copy so dead players immediately know it is a private ghost minigame.
8. **[P2]** Prevent `On`/`Off` toggle text from wrapping below descriptions in House Rules on `390x844`.
9. **[P3]** Polish Home avatar tap affordance, `Ready-made evenings` vs `Ready-made decks` labels, and Game Over Awards candle alignment.
