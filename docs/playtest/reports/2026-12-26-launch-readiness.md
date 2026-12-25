# Pocket Werewolf — Consolidated Launch Readiness Report

> **Disclaimer:** Scores and UX observations below combine controlled local black-box AI playtests (`2026-12-26-initial-playtest.md` and `suite-balanced`) with deterministic Playwright diagnostics. They are **not** measured human user satisfaction. Verified bugs, subjective AI assessments, and hypotheses requiring real human testing are separated explicitly, and untested/partial scenarios are reported honestly.

## Launch Gatekeeper Verdict

**VERDICT: CONDITIONAL GO (Fix 2 P1s + Complete Stage 1 Human Evening Before Public Launch)**

- **Technical stability is strong:** `0` console errors, `0` page errors, `0` failed requests, `0` PostHog leaks in dev/local (`posthogRequests: 0`), `0` axe-core violations on Lobby and Role Reveal, `0` horizontal overflow at `320x568` and `200%` text scale, and `0` sub-44px touch targets across audited core screens.
- **Why not unconditional Go:**
  1. Two verified **P1** mobile UX defects (`Tap to hide` clipping on Role Reveal at `390x844`/`320x568`, and `Start night` enabled before the host views their own role).
  2. **Stage 1 human validation (`ROADMAP.md`) is still incomplete:** Zero recorded real-phone evenings (iPhone + Android), zero real-TV sessions, and zero human audio listening checks.
  3. Three automated multi-context/locale modules (`Localization` full 4-locale sweep, `Living Room TV` live pairing, and `Multiplayer Chaos` guest-drop) hit black-box runner selector timeouts and remain **Partial** pending a dedicated selector-fixed re-run.

## Run Metadata

- **Date:** `2026-12-26`
- **Tested Commit SHA:** `a9767b7` (`fix/measure-production-only`)
- **Environment:** `npm run dev:local` (`http://localhost:5174`, PGlite in-memory, PostHog disabled)
- **Raw Telemetry:** `test-results/playtest/suite-balanced/suite-telemetry.json`, `test-results/playtest/initial-mobile/telemetry.json`
- **Screenshots:** `test-results/playtest/suite-balanced/screenshots/`, `test-results/playtest/initial-mobile/screenshots/`
- **Game Code Modified:** None (`src/`, `supabase/`, `site/`, `tests/`, `package.json` untouched).

---

## 20-Scenario Coverage Matrix

| # | Scenario | Priority | Status | Key Result | Evidence |
| :-: | :--- | :-: | :--- | :--- | :--- |
| 1 | **Blind First-Time Player** | P0 | **Executed** | Completed full 6-player game (Home to Game Over + Rematch) with 0 crashes; surfaced 2 P1s & 5 P2s | `2026-12-26-initial-playtest.md` (isolated browser subagent) |
| 2 | **Social Media Visitor** | P0 | **Executed** | Loaded `/?utm_source=instagram` cleanly (`390/390`, 0 errors, **0 PostHog calls**) | `suite-telemetry.json` (`socialMediaVisitor`) |
| 3 | **Impatient Player** | P1 | **Executed** | Survived rapid double-clicks on `Create room` & `Start game` with 0 errors; confirmed `Start night` enabled before reveal | `suite-telemetry.json` (`impatientPlayer`) |
| 4 | **Experienced Player** | P1 | **Executed** | Inspected `Roles`, `House rules`, and `Votes So Far` in initial run; found `On`/`Off` wrap & `Ready-made evenings/decks` overlap | `2026-12-26-initial-playtest.md` |
| 5 | **Real Party Night** | P0 | **Partial** | Single-human + 5 bots completed full game + Rematch; 2-human + 4-bot multi-game blocked by guest join selector | `initial-playtest.md` + `suite-telemetry.json` (`partyAndChaos`) |
| 6 | **Multiplayer Chaos** | P0 | **Partial** | Guest invite join timed out in automated script; host takeover & concurrent mid-game drop need dedicated 2-context re-run | `suite-telemetry.json` (`partyAndChaos`) |
| 7 | **Eliminated Player** | P1 | **Executed** | Died Night 1; vote buttons properly disabled on Voting 1; Ghost `Name your suspect` copy felt ambiguous | `2026-12-26-initial-playtest.md` |
| 8 | **Art Director** | P1 | **Executed** | Visual review of Home, Lobby, Role Reveal (`320x568` & `390x844`), `200%` text, Game Over: strong Woodcut Almanac identity | Inspected PNGs (`01-home`, `02-lobby`, `03-mobile-320-role-reveal`, `03-mobile-200pct-home`) |
| 9 | **Emotional Journey** | P1 | **Executed (AI Heuristic)** | Strong day/night palette shift and Game Over payoff; Night decoy math avatars briefly break immersion | Subjective AI synthesis; requires human validation |
| 10 | **Audio Director** | P1 | **Not Verifiable by AI** | Headless Chromium cannot evaluate loudness, tone, or narrator pacing; **explicitly unverified** | `audioAudiblyVerified: false` |
| 11 | **Mobile Torture** | P0 | **Executed** | `320x568` & `200%` text scale: **0 overflow**, **0 sub-44px targets**; Role Reveal `Tap to hide` clips at bottom | `suite-telemetry.json` (`mobileTorture`) + PNGs |
| 12 | **Living Room TV** | P0 | **Partial** | `960x540` `/?tv` waiting screen captured; live pairing + guest join timed out in script | `suite-telemetry.json` (`livingRoomTvAndIntegrity`) |
| 13 | **Accessibility** | P1 | **Executed** | **axe-core:** `0` violations on Lobby & Role Reveal; `1` moderate on cold Home (`page-has-heading-one` during initial render); `0` sub-44px targets | `suite-telemetry.json` (`accessibility`) |
| 14 | **Localization** | P1 | **Partial** | TR and EN verified (`"1 players"` pluralization bug in EN); automated FR/DE sweep hit Settings modal selector collision | `suite-telemetry.json` (`localization`) |
| 15 | **Slow Network** | P0 | **Executed** | Slow 3G + 4.5s offline: recovered cleanly in room (`0` errors); offline banner did not appear within 4.5s (requires ~9s / 2 failed polls) | `suite-telemetry.json` (`slowNetwork`) |
| 16 | **Game Integrity** | P0 | **Partial** | Dead-player vote lockout verified; 2-context TV/Guest secret-isolation check blocked by guest join selector | `initial-playtest.md` + `suite-telemetry.json` |
| 17 | **Soak Test** | P0 | **Not Executed (Blocked)** | 3-rematch soak blocked by guest join selector in `partyAndChaos`; single Rematch verified clean | `suite-telemetry.json` (`partyAndChaos`) |
| 18 | **Independent Reviewer** | P1 | **Executed** | Consolidated critical audit separating Verified Bugs, Subjective AI Assessments, and Human Hypotheses | Section below |
| 19 | **Monetization** | P2 | **Executed (Conceptual)** | No paid code exists; evaluated natural non-intrusive value moments against `docs/strategy/PRODUCT_STRATEGY.md` | Section below |
| 20 | **Launch Gatekeeper** | P0 | **Executed** | Conditional Go verdict with deduplicated P0–P3 backlog and Stage 1 human checklist | Top of report |

---

## Deduplicated Findings Backlog (Prioritized)

### P0 — Blocking
None observed in executed scenarios.

### P1 — Major

1. **[P1] Role card `"Tap to hide"` clipped vertically on `390x844` and `320x568` mobile**
   - **Category:** `Verified Bug` | **Confidence:** `High`
   - **Evidence:** `2026-12-26-initial-playtest.md` (`390x844` Blind Minion) and `test-results/playtest/suite-balanced/screenshots/03-mobile-320-role-reveal.png` (`320x568` Werewolf).
   - **Repro:** Start game on `320x568` or `390x844`, tap `Tap to reveal`.
   - **Expected / Actual:** Full card + `"Tap to hide"` visible above footer / clipped or pushed behind sticky `Start night` footer.
   - **Impact:** Degrades the signature secret-reveal moment on standard mobile screens.
   - **Suggested Fix:** Add scroll clearance / bottom padding above the sticky footer or tighten vertical card spacing on short viewports.

2. **[P1] Host can tap `Start night` before revealing their own role**
   - **Category:** `Verified Bug` | **Confidence:** `High`
   - **Evidence:** `test-results/playtest/initial-mobile/screenshots/04-role-reveal.png` and `suite-telemetry.json` (`impatientPlayer.startNightEnabledBeforeReveal: true`).
   - **Repro:** Start game as host; do not tap `Tap to reveal`.
   - **Expected / Actual:** `Start night` disabled or confirms before advancing / immediately clickable.
   - **Impact:** Impatient or first-time hosts can start Night 1 without knowing their own role.
   - **Suggested Fix:** Require host to reveal their role once before enabling `Start night`.

### P2 — Improvement

3. **[P2] English pluralization bug (`"1 players, 1 ready"`, `"4 roles, 1 players"`)**
   - **Category:** `Verified Bug` | **Confidence:** `High`
   - **Evidence:** `test-results/playtest/initial-mobile/screenshots/02-lobby-initial.png`.
   - **Suggested Fix:** Add singular/plural handling for `1 player` vs `N players` in `src/i18n/locales/en.ts`.

4. **[P2] Chat quick-reaction emoji bar overflows horizontally on `390x844`**
   - **Category:** `Verified Bug` | **Confidence:** `High`
   - **Evidence:** Initial `390x844` run — 8th emoji (`😱`) clipped offscreen right with no scroll cue.
   - **Suggested Fix:** Wrap into a 2×4 grid or adjust spacing while preserving `44px` tap targets.

5. **[P2] House Rules `On`/`Off` status wraps onto a new line on `390x844`**
   - **Category:** `Verified Bug` | **Confidence:** `High`
   - **Evidence:** Initial `390x844` run (`Doctor Self-Protect`, `Quiet First Night`).
   - **Suggested Fix:** Apply `shrink-0` / `flex-nowrap` to the right-hand toggle status column.

6. **[P2] Offline banner does not appear during brief (<5s) disconnects**
   - **Category:** `Verified Bug` | **Confidence:** `High`
   - **Evidence:** `suite-telemetry.json` (`slowNetwork.offlineBannerVisible: false` after 4.5s offline; recovered cleanly on reconnect).
   - **Suggested Fix:** Listen to `window` `offline` event (in addition to failed poll count) to surface immediate offline feedback.

7. **[P2] Night decoy math buttons display bot avatars, resembling player targeting**
   - **Category:** `Subjective AI Assessment` | **Confidence:** `High`
   - **Evidence:** Initial First-Time Player run on Night 1.
   - **Suggested Fix:** Remove player avatars from decoy math answer buttons.

8. **[P2] Lobby configuration rows lack chevron affordances**
   - **Category:** `Subjective AI Assessment` | **Confidence:** `High`
   - **Evidence:** `02-lobby-initial.png` (`Someone without a phone?`, `Roles (4)`, `House rules`).
   - **Suggested Fix:** Add right-aligned chevron (`›`) to tappable rows.

9. **[P2] Ghost `Name your suspect` prompt reads like an alive-player action**
   - **Category:** `Subjective AI Assessment` | **Confidence:** `Medium`
   - **Evidence:** Initial First-Time Player run on Day 1 & Voting 1 after Night 1 death.
   - **Suggested Fix:** Label explicitly as `"Ghost guess — hidden from living players"`.

### P3 — Polish

10. **[P3] Cold Home `axe-core` `page-has-heading-one` during initial loading flash** — *Category:* `Verified Bug` | *Confidence:* `Medium` (`axeHome.violationsCount: 1`, `axeLobby: 0`, `axeRoleReveal: 0`). Ensure loading state or shell renders a single `<h1>` or `aria-busy` landmark.
11. **[P3] Home avatar button lacks tap/edit affordance** — *Category:* `Subjective AI Assessment` | *Confidence:* `Medium`.
12. **[P3] `Ready-made evenings` vs `Ready-made decks` naming overlap** — *Category:* `Subjective AI Assessment` | *Confidence:* `Medium`.
13. **[P3] Awards candle icon sits on its own row on Game Over (`390x844`)** — *Category:* `Subjective AI Assessment` | *Confidence:* `Medium`.

---

## Specialist Reviews

### Art Director & Emotional Journey
- **Woodcut Almanac craft:** High-contrast blackletter display type, sage parchment vs charcoal night palette, and custom woodcut art (especially the red-eyed Werewolf card at `320x568`) give the game an unmistakable tabletop identity.
- **200% text & `320x568` resilience:** Zero horizontal overflow and zero sub-44px targets even under extreme mobile torture (`320x568` and `200%` root font scale).
- **Emotional arc:** Strong anticipation (carved cover, hatched `?` card back) and satisfying Game Over payoff (`Who was who`, awards, share card). Fixing Role Reveal clipping and decoy-math avatar confusion will tighten the peak moments.

### Audio Director
- **Status: Not Verifiable by AI.** Headless Chromium cannot judge narrator clarity, pacing, or procedural wood/skin sound balance in a real room. Requires human listening on physical iPhone and Android speakers.

### Independent Reviewer
- **What AI proved:** Engineering fundamentals (zero crashes, zero console/network errors, zero PostHog leaks in dev, strong responsive/a11y baseline) and concrete mobile layout/copy defects.
- **What AI did NOT prove:** Whether 6 real friends laugh, argue, hear the narrator over conversation, or want a third game in a row. Do not treat AI rubric scores as substitutes for Stage 1 human evenings.

### Monetization (P2 — Conceptual)
- No payment or entitlement code exists (aligned with `docs/strategy/PRODUCT_STRATEGY.md`).
- Natural, non-intrusive future value moments observed in the flow: (1) Recorded Narrator voice packs in Menu/Settings, (2) Collectible physical woodcut decks mirroring the strong Role Reveal card art, (3) Shareable end-of-night broadsheet (`The Village Chronicle`) building on the existing Game Over share card.

---

## Mandatory Pre-Launch Human Verification Checklist (Stage 1)

1. Play **2–3 consecutive games** with 6 real people on physical iPhone + Android phones (lock screen mid-night, brief airplane mode, narrator audio on).
2. Watch **3 first-time players** silently from invite link to lobby (`<30s` target).
3. Test **1 real TV** (`/?tv` pairing + readability from couch distance) and **1 VoiceOver / TalkBack** session.
4. Re-run the 3 partial automated suite modules (`Localization` FR/DE, `Living Room TV` live pairing, `Multiplayer Chaos` / `Soak`) after fixing the runner's modal/join selectors.
