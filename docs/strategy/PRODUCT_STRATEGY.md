# Pocket Werewolf — Product Strategy

> **Status:** Living strategy document. Commercial models, ecosystem concepts, and growth experiments listed here are **hypotheses to validate**, not development commitments.
>
> **Engineering & quality priority:** Stage 1 ("Proven") in [ROADMAP.md](../../ROADMAP.md) remains the prerequisite before building new gameplay features or payment infrastructure. Marketing and trailer work may run in parallel to bring real players into the validation funnel.

## 1. Product Positioning

Pocket Werewolf is a **moderator-free, table-first social deduction party game** designed to strengthen face-to-face interaction.

- **Zero friction:** No accounts, no app-store install, no server setup for players.
- **Adaptable to the table:** Works on individual phones, one shared phone passed around, or paired with a TV screen. Avoid positioning as TV-only; most casual game nights happen in cafes, dorms, living rooms, or camps without a TV.
- **Clear differentiation:** Online-first games such as Wolvesville or Among Us keep attention inside screens. Pocket Werewolf handles night logic, timers, and narration quietly so players look at each other.
- **Tactile identity:** The woodcut aesthetic sets the game apart from neon or cartoon party apps and supports the perceived value of a tabletop game.

## 2. Potential Product Ecosystem (Hypotheses)

These are provisional product hypotheses. Names, scope, and commercial models may change based on validation.

| Product | Role in Ecosystem | Status |
| :--- | :--- | :--- |
| **Pocket Werewolf Web** | Existing free, open-source browser/PWA game (`v2.21.0`). Primary acquisition funnel and community core. | Live |
| **Pocket Werewolf Companion** | Digital narrator, night-order manager, timer, and soundscape for groups playing with physical cards. | Hypothesis |
| **Pocket Werewolf Party Edition** | Potential offline, local-network premium desktop/TV release (Steam / itch.io). Host buys once; players join free via browser. | Hypothesis |
| **Pocket Werewolf Physical** | Collectible woodcut card decks paired with QR access to the digital companion. | Hypothesis |

## 3. Licensing Considerations (GPL-3.0)

Pocket Werewolf is licensed under [GPL-3.0](../../LICENSE).

- **Commercial use is permitted:** GPL-3.0 does not prohibit selling copies of the software or charging for hosted, server-side services.
- **Client-side paywalls are ineffective:** Because recipients receive the source code and GPL-3.0 Section 3 waives anti-circumvention restrictions, gating client-side features inside the GPL web app is fragile and misaligned with user trust.
- **Viable commercial boundaries:**
  1. **Separate non-GPL creative assets:** Recorded narrator voice packs, folklore art, and atmosphere themes distributed under their own commercial license outside the GPL codebase.
  2. **Hosted / server-side services:** Convenience, managed rooms, or venue tools where value lives on the server.
  3. **Physical goods:** Printed woodcut decks and tabletop accessories.
  4. **Dual-licensing:** Possible only while copyright is held by a single author (or with a Contributor License Agreement for external PRs).
- **Voice and audio rights:** Any recorded or synthesized narrator pack must carry explicit commercial-use rights for both the voice talent (written consent) and model weights, as noted in [NARRATOR_SCRIPT.md](../NARRATOR_SCRIPT.md).

## 4. Signature Experiences

Focus on deepening the existing table experience rather than adding more roles or rules.

- **The Village Chronicle (Story of the Evening):** A personalized woodcut newspaper broadsheet generated at the end of a game night. Highlights dramatic events, best bluffs, unexpected betrayals, player awards, and evening winners. Built deterministically from match events (zero per-game AI cost, privacy-friendly) and formatted for WhatsApp and Instagram Stories sharing.
- **Recorded Narrator:** Pre-recorded voice packs in four languages using [NARRATOR_SCRIPT.md](../NARRATOR_SCRIPT.md). Zero per-game marginal cost and the highest lift to perceived production quality.
- **Hybrid Companion Mode:** Players use physical woodcut cards on the table; a single phone or TV runs only the narrator, night order, timers, and sound cues. Eliminates phone-staring during daytime debate.
- **Offline LAN Party Box:** Running the existing PGlite local backend (`scripts/localSupabase.ts`) is only the starting point. Before committing to a desktop/Steam build, run a dedicated **feasibility study** covering:
  - Local network discovery and connectivity across home routers
  - Anonymous authentication and Realtime transport over LAN
  - HTTPS / local certificate constraints (PWA, Web Audio, camera QR scanning)
  - OS firewall prompts (macOS, Windows, SteamOS)
  - Host lifecycle and graceful room shutdown
  - Packaging and distribution (Steam / itch.io)

## 5. Commercial Hypotheses

Every commercial model below is unvalidated. Do not build payment or entitlement infrastructure until demand is proven.

| Idea | Potential Value | Cost | Risk | Dependencies | Validation Method | Trigger Condition |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **Party Edition (one-time, Steam / itch.io)** | Strongest digital revenue path; Jackbox-style "host buys, friends play free" | Medium–High (packaging, LAN feasibility, store setup) | LAN/firewall friction; low wishlist conversion | LAN feasibility study; recorded narrator | Steam Coming Soon / itch.io pay-what-you-want test | Proven willingness to pay + positive LAN feasibility |
| **Recorded Narrator & Folklore Packs** | High margin, zero per-game cost, GPL-safe separate assets | Low–Medium (recording/licensing) | Voice quality or localization misses tone | Commercial audio rights; `NARRATOR_SCRIPT.md` | Early-access waitlist or itch.io pack test | Consistent positive feedback on pilot TR/EN voice pack |
| **Physical Woodcut Decks** | High brand value, gift appeal, natural fit for woodcut art | Medium–High (print, shipping, customs, returns) | **Unproven margins**; inventory and fulfillment overhead | Print-ready deck layout (`site/CardsPage.tsx`) | Print-on-demand (POD) or preorder campaign | Preorder threshold covers print run with verified net margin |
| **B2B / Venue Host Pro (Long-term)** | Recurring revenue from board-game cafes, university clubs, event organizers | Medium (billing, venue controls) | Small initial market; support overhead | Proven organic adoption in clubs/cafes | Direct outreach to 10–15 cafes/clubs | Venues actively request multi-room or branded hosting |
| **Corporate & Event Licenses (Long-term)** | High ticket size per event | Medium (20–30 player scaling, invoicing, facilitator mode) | Long sales cycle; custom support demands | Stable large-room gameplay | Inbound inquiry or pilot event | Recurring inbound requests from event facilitators |

## 6. Technical & Financial Sustainability

Keep the existing Supabase + static frontend architecture. Do not add a separate game server or a second realtime transport.

- **Adaptive polling (`src/hooks/useRealtimeRoom.ts`):** `pollDelay()` currently polls `getPlayerView` every 3 seconds even when the Realtime channel is `SUBSCRIBED`. Increasing the fallback interval while Realtime is healthy should reduce egress on the Supabase free tier (currently 200–500 games/month per [DEPLOYMENT.md](../DEPLOYMENT.md#how-many-rooms-fit)). **Verify with a before/after traffic benchmark** rather than assuming savings.
- **Already implemented (`supabase/schema.sql`):**
  - Per-action rate limits via `private.limit_rate` (`create_room`, `room_action`, `chat`, `room_password`, `offer_tv`, `pair_tv`, `error_report`)
  - Optional room-creation password (`admin_password`)
  - Nightly `pg_cron` cleanup (`cleanup_daily_game_logs`) and 90-day anonymous user pruning
  - Lightweight `error_reports` collection
- **Deferred (premature optimization):** Cost Protection Layer, server-side entitlement system, capacity orchestration, and delta updates. Implement only when real traffic approaches free-tier limits or validated revenue requires entitlements.

## 7. Product Validation

Real-world proof from Stage 1 of [ROADMAP.md](../../ROADMAP.md) takes precedence over new features.

### Core Hypotheses to Validate

1. **Frictionless evening:** Six players on real iPhone and Android devices complete three games in a row without reloads or explanations.
2. **Fast onboarding:** A first-time player goes from invitation link/QR to lobby seat in under 30 seconds.
3. **Organic shareability:** Players share end-of-night summaries or ask for the game link without prompting.
4. **Willingness to pay:** Hosts are willing to pay a one-time fee ($5–15) for recorded narration, atmosphere packs, or a Party Edition (tested via waitlist or itch.io before writing payment code).

### Privacy-Friendly Metrics

Track only minimal, cookie-free counters (e.g., Cloudflare Web Analytics or aggregate database counts): rooms created, games completed, rematch rate, and invite-to-lobby time.

## 8. Marketing & Growth

Marketing runs in parallel with Stage 1 to recruit real players and test organic pull.

### Audit of Existing Media Pipeline (`brag-output/`)

- The repository already contains a deterministic, zero-cost video pipeline in `brag-output/` (`brag-plan.md`, `work/video.html` driven by `window.setTime(t)`, Playwright frame capture in `work/render_frames.py`, procedural audio in `work/generate_audio.py`, and ffmpeg assembly).
- However, the existing trailer targets `v2.7.0` (old dark-mode UI, 10 roles, developer-humor tone).

### Updated Content Strategy

- **Main woodcut trailer (45–60s):** Rebuild around the current woodcut aesthetic, table tension, narrator voice, and player-facing experience (phones, shared phone, TV, physical cards). Keep a separate short developer/open-source cut only for GitHub, Hacker News, or Product Hunt.
- **Role Spotlight Shorts (9:16 vertical):** Extend the HTML + Playwright + ffmpeg pipeline to `1080x1920`, pulling directly from `src/woodcut/RoleCut.tsx`, `src/config/roleFigures.ts`, and `src/i18n/locales/`.
  - **Pilot first:** Produce **3 pilot shorts** (e.g., Werewolf, Seer, Jester) in English and Turkish, publish, and measure retention and link clicks before batching all 21 roles.
- **Real-world clips:** Mix scripted motion graphics with real friend-group reactions, funny betrayals, TV setups, and printed card tables.
- **Multilingual SEO funnel:** Connect the existing four-language role pages (`site/RolePage.tsx`) and printable cards (`site/CardsPage.tsx`) directly to instant-play calls to action. Prioritize English and Turkish content first.

## 9. Roadmap Alignment Matrix

| Category | Item | Value | Cost | Risk | Validation / Trigger |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Validated priorities** | Stage 1 real-phone, first-timer, and TV tests | High | Low | Low | Run immediately; fixes take top priority |
| **Validated priorities** | Adaptive polling benchmark (`useRealtimeRoom.ts`) | High | Low | Low | Before/after egress benchmark against [DEPLOYMENT.md](../DEPLOYMENT.md) |
| **Hypotheses to validate** | Willingness to pay ($5–15 one-time) | High | Low | Low | Waitlist / itch.io pay-what-you-want before payment code |
| **Hypotheses to validate** | Offline LAN Party Box feasibility | High | Low (study) | Medium | Complete LAN/HTTPS/firewall/packaging feasibility study |
| **Commercial opportunities** | Recorded Narrator & Folklore Packs (non-GPL) | High | Low–Med | Medium | Pilot TR/EN voice pack + commercial license verification |
| **Commercial opportunities** | Party Edition (Steam / itch.io) | High | Med–High | Medium | Triggered by positive LAN study + WTP proof |
| **Commercial opportunities** | Physical Woodcut Decks (POD / Preorder) | Med–High | Med–High | High | Triggered by preorder demand with verified unit margin |
| **Growth experiments** | Woodcut main trailer + 3 pilot Role Shorts | High | Low | Low | Reuse `brag-output/` pipeline; batch 21 only if pilot converts |
| **Growth experiments** | SEO role/card pages to instant-play funnel | Medium | Low | Low | Track click-through from `site/` to game rooms |
| **Premium experience ideas** | The Village Chronicle (woodcut broadsheet) | High | Low–Med | Low | Deterministic template; track end-of-night share rate |
| **Premium experience ideas** | Hybrid Companion Mode (physical cards + narrator) | High | Medium | Low | Validate demand with tabletop/physical-card testers |
| **Long-term possibilities** | B2B / Venue Host Pro (cafes, clubs, universities) | Medium | Medium | Medium | Triggered by organic venue adoption |
| **Long-term possibilities** | Corporate & Event Licenses (20–30 players) | Medium | Medium | Medium | Triggered by recurring inbound facilitator requests |
| **Deferred / rejected** | Casual-player Host Pro subscription | Low | Medium | High | Rejected: low monthly play frequency causes high churn |
| **Deferred / rejected** | Managed private Supabase hosting service | Low | High | High | Deferred: cannibalized by free tier + `npm run setup:server` |
| **Deferred / rejected** | Cost Protection Layer, entitlements, delta updates | Low now | Medium | Low | Deferred: premature until traffic or revenue triggers |
| **Deferred / rejected** | Per-game LLM/AI narration or AI-written stories | Low | High | High | Rejected: recurring per-game cost and privacy trade-offs |
