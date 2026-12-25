# Pocket Werewolf — Autonomous AI Playtesting Architecture

This document defines the architecture, tooling decisions, black-box boundaries, safety guardrails, and multiplayer simulation feasibility for Pocket Werewolf's AI playtesting framework.

## 1. Existing Infrastructure Analysis

Pocket Werewolf already has a strong testing and local execution foundation that makes low-cost, isolated AI playtesting practical without adding external services:

- **In-process local backend (`vite.local.config.ts` + `scripts/localSupabase.ts`):** `npm run dev:local` runs the full app at `http://localhost:5174` backed by an in-memory PGlite Postgres instance executing the real `supabase/schema.sql`, complete with anonymous auth, Realtime WebSockets (`ws`), and bots. It requires no Docker, no Supabase account, and no `.env`.
- **Production-only analytics (`src/utils/measure.ts`):** `mayMeasure()` returns `false` unless `import.meta.env.PROD` is true, `VITE_POSTHOG_KEY` is set, and the Supabase URL matches the built production URL. Running against `npm run dev:local` cannot pollute PostHog or production metrics.
- **Playwright E2E suite (`playwright.config.ts`, `tests/e2e/`):** Playwright `1.66.1` with Chromium (Pixel 7) and WebKit (iPhone 15) is already installed. Existing specs (`twoPhones.spec.ts`, `sharedPhone.spec.ts`, `tvPairing.spec.ts`, `weakConnection.spec.ts`, `everyRole.spec.ts`, `largeText.spec.ts`, `crashPage.spec.ts`) verify technical correctness, but they bypass discovery (pre-seeding `localStorage` in `tests/e2e/phone.ts`) and do not evaluate comprehension, visual craft, or game feel.
- **Bot simulation (`scripts/botGames.mjs`, `scripts/simulate-roles.mjs`):** Built-in Postgres bots already support 3 difficulty levels and quick-phrase reactions, enabling single-human full games and hybrid multiplayer tests.

## 2. Tool Evaluation Matrix

| Tool | Role | Verdict | Rationale |
| :--- | :--- | :--- | :--- |
| **Local PGlite (`npm run dev:local`)** | Isolated game backend | **Adopt (Default)** | Zero cost, zero prod risk, real SQL rules and Realtime, instant reset on restart. |
| **Playwright browser contexts** | Browser automation, traces, ARIA, viewports | **Adopt (Core)** | Already installed; supports isolated multi-context sessions, mobile emulation, `trace.zip`, console/network capture, and DOM audits. |
| **Screenshot & multimodal visual analysis** | Woodcut design, hierarchy, game-feel review | **Adopt (Core)** | Essential for judging visual craft, readability, and layout density without brittle pixel diffs. |
| **Playwright traces (`trace.zip`)** | Post-run technical diagnostics | **Adopt (Core)** | Captures exact timeline, network timings, DOM snapshots, and errors for reproducible bug reports. |
| **Claude Code Skill (`.claude/skills/playtest/`)** | Repeatable operator workflow | **Adopt (Core)** | Version-controlled personas, scenarios, rubric, and report templates usable on demand. |
| **Claude Code Subagents** | Isolated player agents (black-box & multiplayer) | **Adopt (Targeted)** | Enforces genuine information isolation (no shared memory, no source code access for black-box players). |
| **Playwright MCP** | Interactive browser control | **Optional** | Useful for ad-hoc exploratory sessions; redundant when Playwright CLI/scripts + browser subagent already cover capture and interaction. |
| **Chrome DevTools MCP** | Performance/memory/a11y deep dives | **Optional (Diagnostics only)** | Reserve for targeted performance or memory-leak investigations, not routine playtests. |
| **Browser Use** | External agentic browser runtime | **Skip** | Adds extra Python/LLM dependency and API cost with no advantage over existing Playwright + Claude vision. |
| **PostHog analytics** | Production user telemetry | **Exclude from playtests** | Never send synthetic playtest traffic to PostHog; use PostHog only for real human validation metrics. |

## 3. Recommended Lean Architecture

```text
Operator (/playtest <mode>)
  ├── Local Target: npm run dev:local (http://localhost:5174, PGlite in-memory)
  ├── Phase A — Black-Box Player Session
  │     ├── Visible UI + Accessibility Tree + Screenshots only
  │     ├── Persona rules (fallible, realistic behavior)
  │     └── Captures: screenshots/, trace.zip, telemetry.json (under test-results/playtest/)
  ├── Phase B — Multimodal Visual & Diagnostic Review
  │     ├── Inspect screenshots for Woodcut Almanac craft & clarity
  │     └── Inspect trace.zip, console/network errors, overflow, touch targets (<44px)
  └── Phase C — Evidence-Based Report
        └── docs/playtest/reports/<YYYY-MM-DD>-<slug>.md
```

### Strict Black-Box vs Diagnostics Separation

- **During Phase A (Player Experience):** The player agent interacts strictly through visible UI elements, accessibility labels, and in-game help/role guides. Reading `src/`, `README.md`, test fixtures, pre-seeding `localStorage`, calling Supabase RPCs directly, or using test-only bypasses is **prohibited**.
- **During Phase B (Technical Diagnostics):** After gameplay ends, the reviewer may inspect `trace.zip`, console/network logs, DOM metrics, and (optionally) source code to diagnose root causes. Player confusion observations from Phase A are never rewritten retroactively.
- **Audio Honesty Rule:** Never claim audio quality, narrator clarity, or sound balance was verified unless audio output was actually recorded and inspected. Mark audio perception as unverified / requires human verification.

## 4. Cost, Safety & Isolation Guardrails

1. **Default environment:** Always target `http://localhost:5174` (`npm run dev:local`). Never target production URLs or real player rooms.
2. **Analytics isolation:** `npm run dev:local` runs in Vite dev mode (`import.meta.env.PROD === false`), preventing `src/utils/measure.ts` from sending events to PostHog.
3. **No external paid APIs:** Playtests must not invoke paid third-party APIs automatically.
4. **Secret & data hygiene:** Never log auth tokens, session secrets, or private room credentials in reports. Store heavy raw artifacts (`trace.zip`, raw screenshots) under `test-results/playtest/` (gitignored).
5. **No automatic code edits:** Playtesting observes and reports; code changes require explicit approval.
6. **Run budgets:**
   - Single-player run: max **60 actions**, max **5 minutes** wall-clock.
   - Multiplayer run: max **25 actions per agent**, max **10 minutes** wall-clock, default **3–6 agents** (hard cap **8 concurrent agents**).

## 5. Multiplayer AI Simulation Feasibility Study

### Built-In Bots vs Isolated AI Subagents

| Dimension | Built-In Game Bots (`supabase/schema.sql`) | Isolated AI Subagents (Separate Browser Contexts) |
| :--- | :--- | :--- |
| **Cost** | Zero tokens, instant | High token cost (scales linearly with player count × turns) |
| **Information isolation** | Server-enforced | Context-enforced (separate Playwright `BrowserContext` + separate subagent) |
| **UI comprehension testing** | None (bots do not use UI) | High (tests invite flow, role cards, voting UI, chat/quick phrases) |
| **Social deduction realism** | Rule-based + quick phrases | Realistic bluffing, accusations, confusion, misclicks |
| **Best use** | Filling seats, stress testing, fast single-player full games | Testing social UX, host/guest sync, and real-time multi-phone clarity |

### Zero-Leak Orchestrator Design

When running multiple AI subagents, a thin technical orchestrator may coordinate startup and phase synchronization, but **must never leak secret state**:

- **Allowed orchestrator messages:** Room invite URL, assigned viewport/device, persona name, and public lifecycle signals ("all players joined", "round ended", "time budget reached").
- **Forbidden orchestrator messages:** Any player's role, night targets, wolf chat, ghost guesses, or another player's screenshot/DOM.

### Scaling Analysis (3, 6, 8, 12, 16 Players)

- **3 players (Hybrid: 2–3 AI subagents + bots):** Highly practical today. Best for testing Host + Guest invite flow, TV pairing, shared phone, and host takeover.
- **6 players (Full AI or 3 AI + 3 bots):** Practical for pre-launch milestones. 6 full subagents cost ~6× a single-player run and take 6–10 minutes; 3 AI + 3 built-in bots delivers ~80% of the UX signal at half the cost.
- **8 players (Hybrid recommended: 3–4 AI + 4–5 bots):** Full 8-agent runs are viable only for occasional release-gate checks due to token cost and turn-coordination latency.
- **12–16 players (Stress/Layout Hybrid only):** Running 12–16 independent LLM subagents is **not cost-effective** (high token burn, browser RAM pressure, slow turn consensus). Instead, run **2–3 AI subagents** (Host, First-Time Player, Design Critic) alongside **10–13 built-in bots or lightweight scripted Playwright guests** to validate dense 16-player layouts, scrolling, voting lists, and TV readability.

### Recommended Rollout

1. **Milestone 1 (Now):** Single-player black-box playtests (First-Time Player, Mobile, Design Review) using `dev:local` + built-in bots.
2. **Milestone 2:** 2–3 subagent multiplayer tests (Host + Guest + TV/Observer) for invite flow, sync, and host takeover.
3. **Milestone 3:** 6-player hybrid social-deduction playtest (3 AI subagents + 3 bots) for pre-launch regression.
