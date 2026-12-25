---
name: playtest
description: >
  Run black-box AI playtests against Pocket Werewolf on a local PGlite server,
  evaluating onboarding, mobile UX, Woodcut Almanac visual quality, accessibility,
  and multiplayer flows with evidence-based reports.
---

# Pocket Werewolf Playtest Skill

Run structured, evidence-based black-box playtests against Pocket Werewolf without touching production infrastructure or modifying game code during observation.

## Modes

- `/playtest first-time-player` — Unassisted first impression, onboarding, lobby, and one full bot-assisted game as a first-time player.
- `/playtest mobile` — Mobile viewport (`390x844`) end-to-end game with overflow and 44px touch-target audits.
- `/playtest multiplayer` — Multi-context playtest (2–6 isolated players; see `docs/playtest/ARCHITECTURE.md` for zero-leak orchestrator rules).
- `/playtest design-review` — Visual inspection of key screens against the Woodcut Almanac design system (screenshots reviewed via vision).
- `/playtest accessibility` — Keyboard/screen-reader semantics, ARIA labels, contrast, and 200% text-scale check.
- `/playtest full` — Combines `first-time-player`, `mobile`, `design-review`, and `accessibility` into one comprehensive report.
- `/playtest regression` — Re-runs baseline scenarios against a new commit SHA and compares findings/scores against the previous report (accounting for AI run variance).
- `/playtest pre-launch` — Full suite plus 2–3 context multiplayer invite/sync/rematch check before a release.

## Reference Files

Read only the files needed for the selected mode:

- Personas: `.claude/skills/playtest/personas.md`
- Scenario Library: `.claude/skills/playtest/scenarios.md`
- Scoring Rubric & Severity Rules: `.claude/skills/playtest/rubric.md`
- Report Template: `.claude/skills/playtest/report-template.md`
- Reusable Black-Box Runner: `.claude/skills/playtest/scripts/playtest-session.mjs`
- Scripted Scenario Suite: `.claude/skills/playtest/scripts/playtest-suite.mjs`
- Architecture & Multiplayer Feasibility: `docs/playtest/ARCHITECTURE.md`

## Non-Negotiable Rules

### 1. Strict Black-Box Player Phase
During gameplay observation:
- Use **only** the visible screen, accessibility tree, visible text, in-game help/role guide, and normal clicks/typing.
- **Never** read `src/`, `README.md`, or test fixtures to decide what to click.
- **Never** pre-seed `localStorage`, call Supabase RPCs directly, or use test-only bypasses.
- Keep technical diagnostics (inspecting `trace.zip`, console/network logs, or source code) strictly **after** the playtest run finishes.

### 2. Safety & Isolation
- Always run against `npm run dev:local` (`http://localhost:5174`, in-memory PGlite). Never target production URLs or real player rooms.
- Do not pollute PostHog (`npm run dev:local` keeps `import.meta.env.PROD === false`).
- Do not modify game code (`src/`, `supabase/`, `site/`) during a playtest run.
- Never leak auth tokens, secrets, or private room credentials into reports.
- Respect budgets: max 60 actions / 5 min for single-player; max 25 actions per agent / 10 min / 8 agents max for multiplayer.

### 3. Audio Honesty
- Never claim audio quality, narrator pacing, or sound effects were verified unless audio was actually captured and inspected. Explicitly mark audio as unverified when running headless/visual-only tests.

### 4. Epistemic Honesty
Separate every finding into one of three categories:
1. **Verified Bug** — Directly observed broken behavior backed by screenshot, console/network log, or trace.
2. **Subjective AI Assessment** — AI judgment of UX clarity, visual hierarchy, or game feel.
3. **Real-Human Hypothesis** — Question that requires real human players on real devices to confirm.

## Execution Workflow

1. **Start local server:** Launch `npm run dev:local` on `http://localhost:5174` (wait until ready).
2. **Run black-box session:** Execute `.claude/skills/playtest/scripts/playtest-session.mjs` (or isolated browser subagent(s) for exploratory/multiplayer modes). Store raw artifacts (`screenshots/`, `trace.zip`, `telemetry.json`) under `test-results/playtest/<run-id>/`.
3. **Visual inspection:** Open captured screenshots with `read_file` and evaluate typography, Woodcut Almanac identity, hierarchy, readability, and game feel.
4. **Diagnostics:** Inspect `telemetry.json` (console errors, network errors, step timings, horizontal overflow, `<44px` touch targets) and `trace.zip` if anomalies occurred.
5. **Stop local server:** Shut down `npm run dev:local` cleanly.
6. **Write report:** Save evidence-based report to `docs/playtest/reports/<YYYY-MM-DD>-<mode>.md` using `report-template.md` and `rubric.md`.
