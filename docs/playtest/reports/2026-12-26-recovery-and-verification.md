# Pocket Werewolf — Playtest Recovery, UX Remediation & Launch Verification

> **Disclaimer:** Automated Playwright runs, `axe-core` audits, and multimodal AI visual reviews do **not** replace human playtesting. Conceptual AI reviews are never counted as functional `PASS`. Real-human Stage 1 acceptance items remain **OPEN** until executed by real people on physical devices.

## Launch Gatekeeper Verdict

**VERDICT: NO-GO FOR PUBLIC LAUNCH TODAY (CODE READY; INFRASTRUCTURE, MARKETING & STAGE 1 HUMAN PROOF OPEN)**

- **Application & UX quality:** Strong. Every verified P1/P2 UI bug from the baseline run has been fixed and verified with before/after telemetry, `0` ESLint errors/warnings, `85/85` Vitest test files passing (including PGlite `playerView.test.ts` and `gameRules.test.ts`), `0` TypeScript errors, `0` PostHog dev/local leaks, `0` `axe-core` violations on Home and Lobby, and `6` independent browser contexts passing game start + chaos checks.
- **Why NO-GO today (aligned with `docs/launch/PRE_LAUNCH_AUDIT.md`):**
  1. **Human Stage 1 (`F4`) is still OPEN:** Zero recorded real-phone evenings (iPhone + Android), zero real TV tests, zero human audio listening checks.
  2. **External Launch Blockers (`PRE_LAUNCH_AUDIT.md`):** DNS propagation (`F1`), HTTPS on `about.pocketwerewolf.com.tr` (`F2`), and re-rendering Turkish/new-URL launch videos (`F5`) are outside local code and must be verified externally.
  3. **3 automated harness scenarios remain `PARTIAL` / `BLOCKED`:** Automated FR/DE Settings sweep, live TV pairing assertion, and 5-game Rematch soak loop hit runner selector/timing issues and are reported honestly below.

## Run Metadata & Before/After Verification

- **Date:** `2026-12-26`
- **Base Commit:** `a9767b7` (`fix/measure-production-only`) + local UX remediation edits
- **Environment:** `npm run dev:local` (`http://localhost:5174`, PGlite in-memory, `posthogRequests: 0`)
- **CI Verification (`make verify`):**
  - `npm run lint`: **PASS** (`0` errors, `0` warnings)
  - `npm run typecheck:tests`: **PASS** (`0` errors)
  - `npm test`: **PASS** (`85/85` test files, including `tests/supabase/playerView.test.ts` & `gameRules.test.ts`)
  - `npm run build`: **PASS** (`dist/` + PWA service worker built in `323ms`)

| Verified Fix | Before (`baseline-recovery`) | After (`post-fix-verification`) |
| :--- | :--- | :--- |
| Role Reveal `Tap to hide` at `320x568` | `bottom: 527`, `footerTop: 500` (**clipped 27px**) | `bottom: 487`, `footerTop: 500` (**13px clearance, PASS**) |
| Role Reveal `Tap to hide` at `390x844` | `bottom: 688`, `footerTop: 696` (8px; clipped on 3-line roles) | `bottom: 673`, `footerTop: 696` (**23px clearance, PASS**) |
| Offline banner within 1.5s | `offlineBannerVisibleFast: false` (`PARTIAL`) | `offlineBannerVisibleFast: true` (**PASS**) |
| English pluralization (`1 player`) | `"1 players, 1 ready"` | `"1 player, 1 ready"` (`lobby.playerSingular` in 4 locales) |
| House Rules `On`/`Off` wrap | Wrapped below long descriptions | `!flex-nowrap` on `Switch` button |
| Chat emoji bar overflow (`390px`) | 8th emoji (`😱`) overflowed right | `flex-wrap justify-between` (zero overflow) |
| Lobby setup row affordance | Static-looking divider rows | Right-aligned `ChevronRight` on tappable rows |

---

## Milestone 1 — Strict 20-Scenario Ledger (Exact Count = 20)

Status counts: **9 `PASS`**, **3 `PARTIAL`**, **2 `BLOCKED`**, **6 `HUMAN REQUIRED`**, **0 `FAIL`**, **0 `NOT RUN`** (`9 + 3 + 2 + 6 = 20`).

| ID | Scenario | Prio | Status | Assertions / Result | Evidence | Blocker | Confidence | Remaining Verification |
| :-: | :--- | :-: | :--- | :--- | :--- | :--- | :-: | :--- |
| S01 | Blind First-Time Player | P0 | **PASS** | Completed full 6-player game (Home to Game Over + Rematch), 0 crashes | `2026-12-26-initial-playtest.md` | None | High | Stage 1 real first-timers |
| S02 | Social Media Visitor | P0 | **PASS** | Loaded `/?utm_source=instagram` cleanly, `0` errors, **`0` PostHog calls** | `suite-balanced/suite-telemetry.json` | None | High | Real Instagram in-app browser |
| S03 | Impatient Player | P1 | **PASS** | Survived rapid double-clicks on `Create room` & `Start game`, `0` errors | `suite-balanced/suite-telemetry.json` | None | High | None |
| S04 | Experienced Player | P1 | **PASS** | Verified `Roles`, `House rules`, `Votes So Far`; `On`/`Off` wrap fixed | `initial-playtest.md` + `Switch.tsx` | None | High | None |
| S05 | Real Party Night | P0 | **HUMAN REQUIRED** | 6 independent browser contexts joined & started cleanly; real-table rhythm requires humans | `post-fix-verification/suite-telemetry.json` | Real humans | Medium | Stage 1 physical evening |
| S06 | Multiplayer Chaos | P0 | **PASS** | 6 contexts: Guest refresh survived, duplicate tab clean, mid-game drop clean, `0` page errors | `post-fix-verification` (`sixPlayersAndChaos`) | None | High | Host takeover (>12s wait) |
| S07 | Eliminated Player | P1 | **PASS** | Dead-player vote lockout verified; Ghost chat & suspect flow functional | `2026-12-26-initial-playtest.md` | None | High | Human ghost clarity check |
| S08 | Art Director | P1 | **HUMAN REQUIRED** | AI visual review passed (Woodcut Almanac, `320x568` & `390x844` post-fix PNGs); human aesthetic sign-off needed | `02-mobile-320-role-reveal.png` | Subjective human taste | Medium | Human visual sign-off |
| S09 | Emotional Journey | P1 | **HUMAN REQUIRED** | AI heuristic positive; real suspense/laughter cannot be proven by AI | `initial-playtest.md` | Real humans | Low | Stage 1 real evening |
| S10 | Audio Director | P1 | **HUMAN REQUIRED** | Headless Chromium cannot evaluate loudness, tone, or narrator pacing | `audioAudiblyVerified: false` | Headless audio | Low | Physical iPhone/Android speakers |
| S11 | Mobile Torture | P0 | **PASS** | `320x568`, `390x844`, `200%` text: `0` overflow, `0` sub-44px targets, `0` clipping post-fix | `post-fix-verification` (`mobileTorture`) | None | High | Physical Safari & Android Chrome |
| S12 | Living Room TV | P0 | **PARTIAL** | `960x540`, `1280x720`, `1920x1080`: `0` overflow, `0` sub-44px; live pairing selector timed out | `post-fix-verification` (`livingRoomTv`) | Harness pairing selector | Medium | Fix pairing selector + real Mi Box |
| S13 | Accessibility | P1 | **PASS** | `axe-core`: `0` violations on Home & Lobby; `0` sub-44px targets | `post-fix-verification` (`accessibility`) | None | High | VoiceOver / TalkBack session |
| S14 | Localization | P1 | **BLOCKED** | TR/EN verified (`1 player` fixed, i18n parity tests pass); automated FR/DE click timed out on Home | `post-fix-verification` (`localization`) | Harness Settings button timing | Medium | Fix FR/DE harness wait |
| S15 | Slow Network | P0 | **PASS** | Offline banner appeared within `1.5s` (`offlineBannerVisibleFast: true`) + clean reconnect | `post-fix-verification` (`slowNetwork`) | None | High | Real cellular/flight-mode toggle |
| S16 | Game Integrity | P0 | **PASS** | Backend RLS/RPC isolation verified (`tests/supabase/playerView.test.ts` 20/20 pass) + closed-card UI isolation verified | `vitest` + `sixPlayersAndChaos` | None | High | Live paired TV role-leak check |
| S17 | Soak Test | P0 | **BLOCKED** | Single Rematch verified; 5-game automated loop timed out waiting for `.woodcut-secret` on game 2 | `post-fix-verification` (`soakTest`) | Harness rematch selector | Medium | Fix soak loop wait |
| S18 | Independent Reviewer | P1 | **HUMAN REQUIRED** | AI synthesis complete; independent human reviewer sign-off not yet performed | This report | Real human reviewer | Medium | External human review |
| S19 | Monetization | P2 | **PARTIAL** | Conceptual review only (no paid code exists); aligned with `PRODUCT_STRATEGY.md` | `docs/strategy/PRODUCT_STRATEGY.md` | No paid features | High | Willingness-to-pay test |
| S20 | Launch Gatekeeper | P0 | **HUMAN REQUIRED** | Code/automated gates green; final Go blocked by `PRE_LAUNCH_AUDIT.md` (`F1`, `F2`, `F4`, `F5`) | `docs/launch/PRE_LAUNCH_AUDIT.md` | External + Stage 1 | High | Close `F1`, `F2`, `F4`, `F5` |

---

## 6-Way Epistemic Separation

1. **Automated Verified:** `make verify` (`85/85` Vitest files, `0` lint/TS errors, clean build), `0` PostHog dev leaks, `0` `axe-core` violations on Home/Lobby, `0` overflow at `320x568` / `200%` / TV resolutions, `0` clipping on Role Reveal post-fix, immediate offline banner, and 6 independent browser contexts + chaos (refresh, duplicate tab, drop).
2. **AI Visual Assessments:** Inspected `02-mobile-320-role-reveal.png` post-fix — Doctor woodcut card, 3-line description, and `Tap to hide` sit cleanly above `Start night` with `13px` clearance at `320x568` and `23px` at `390x844`.
3. **Real-Human Verification Required (OPEN):** Physical iPhone + Android evening (6 players, 3 games), silent observation of 3 first-time players, real TV (`/?tv`), VoiceOver/TalkBack, and human audio/narrator listening.
4. **Harness-Blocked Items:** `S12` live TV pairing click, `S14` FR/DE Settings sweep, and `S17` 5-game soak loop (harness selector/wait issues, not game crashes).
5. **Verified Game Bugs & Deliberate Non-Changes:**
   - **Fixed:** Role Reveal clipping (`woodcut.css`), House Rules `On`/`Off` wrap (`Switch.tsx`), Chat emoji overflow (`TownChat.tsx`), immediate offline feedback (`useRealtimeRoom.ts`), English `1 player` pluralization (`locales/*.ts` + `LobbyView.tsx`), Lobby row chevrons (`LobbyView.tsx`).
   - **Intentionally NOT Changed (Design Rationale):**
     - `DreamMathMinigame.tsx` player avatars: **Intentional anti-shoulder-surfing security** (lines 90–93) so neighbors glancing at a phone at night cannot distinguish awake vs sleeping players.
     - `RoleRevealPhase.tsx` `Start night` enabled before reveal: **Intentional host/shared-phone agency** (and `roleReveal.hostHint` already guides the host). Hard-blocking risks breaking shared-phone flows and E2E tests.
6. **Deferred Subjective P3s:** Home avatar tap badge, `Ready-made evenings/decks` rename, and Awards candle icon row alignment (deferred to avoid unnecessary visual/i18n churn before Stage 1 human feedback).

---

## `docs/launch/PRE_LAUNCH_AUDIT.md` Blocker Status Check

| Audit ID | Blocker | Status |
| :---: | :--- | :--- |
| **F1** | DNS propagation (`pocketwerewolf.com.tr` on `1.1.1.1`) | **Open (External)** — verify with `dig @1.1.1.1` & mobile data |
| **F2** | HTTPS on `about.pocketwerewolf.com.tr` (`/privacy/`) | **Open (External)** — depends on F1 + GitHub Pages Enforce HTTPS |
| **F3** | CI/CD Wait-for-Database deploy gate | **Fixed in `#247`** — verify on next `main` deploy |
| **F4** | No evening with real people (Stage 1) | **Open (Human Required)** |
| **F5** | Videos in `media/out/` show old URL / missing TR renders | **Open (Marketing)** — re-render after UI freeze |
| **F6** | Invite source lost in PostHog | **Fixed in `#247`** |
| **F7–F12** | Prod PostHog funnel, Supabase 30/hr IP limit, >200 conn fallback, uptime alert, rollback drill, DMARC | **Open (Ops / Pre-launch)** |

## PR Separation Note

Per execution constraints, keep commits cleanly separated into two PRs:
- **PR 1 (Playtest Harness & Reports):** `.claude/skills/playtest/*`, `docs/playtest/*`
- **PR 2 (Verified UX Remediation):** `src/woodcut/woodcut.css`, `src/woodcut/Switch.tsx`, `src/components/game/TownChat.tsx`, `src/hooks/useRealtimeRoom.ts`, `src/components/lobby/LobbyView.tsx`, `src/i18n/locales/{en,tr,fr,de}.ts`
