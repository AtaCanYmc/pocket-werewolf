# ADR: Remote MCP (Streamable HTTP) Feasibility (DX-08)

- **Status:** Deferred (Default No-Go)
- **Date:** 2026-12-28
- **Scope:** Feasibility study, architecture options, authentication design, threat model, and cost model for a hosted remote MCP endpoint.
- **Runtime impact:** None. No remote endpoint, secret provisioning, database migration, or public API change is introduced. Local stdio (`@pocket-werewolf/mcp`) remains the only supported MCP transport.

## 1. Decision

**Defer remote MCP implementation.** Keep `@pocket-werewolf/mcp` on local stdio transport until there is measured demand from local MCP users, a funded hosting owner, and separate security sign-off.

A stateless serverless endpoint (such as Supabase Edge Functions) cannot safely hold an active Pocket Werewolf seat because the database enforces a **25-second presence deadline** on AI seats during running games. Supporting remote Streamable HTTP requires a **stateful, long-lived lease worker** with authenticated principal binding, strict tenant isolation, fixed backend allowlisting, and ongoing operational cost. None of those are justified before local stdio adoption is proven.

## 2. Verified Baseline Constraints

All figures below are verified directly against the current repository (`supabase/schema.sql`, `packages/sdk/src/seat.ts`, `packages/mcp/src/server.ts`, `docs/SUPABASE_PRICING.md`).

| Mechanism | Verified value | Source | Implication for Remote MCP |
| --- | --- | --- | --- |
| Away threshold | `25 seconds` (`seen_at <= clock_timestamp() - INTERVAL '25 seconds'`) | `supabase/schema.sql` (`private.is_away`) | Any seat silent for >25s is considered away. |
| AI takeover | Active-game silent AI (`is_ai AND NOT is_bot`) replaced by DB bot; host transferred if needed | `supabase/schema.sql` (`private.replace_silent_ai`, called from `public.heartbeat`) | If an MCP client pauses >25s between tool calls and no background worker sends heartbeats, the AI seat is permanently converted into a DB bot. |
| SDK heartbeat interval | `10,000 ms` (6 RPCs/min) | `packages/sdk/src/seat.ts` (`HEARTBEAT_MS`) | Requires a live background timer while seated. |
| SDK view poll interval | `3,000 ms` (20 RPCs/min) | `packages/sdk/src/seat.ts` (`REFRESH_MS`) | Steady-state background load is **26 RPCs/min per seat** (~0.433 RPCs/s) before moves, chat, or `wait` wakeups. |
| MCP wait bound | `45,000 ms` | `packages/mcp/src/server.ts` (`DEFAULT_WAIT_MS`) | Long-running `wait` calls exceed short serverless request timeouts if a client expects SSE/Streamable HTTP streaming. |
| Unread buffer & speech cap | `32` snapshots, `3` spoken messages/phase | `packages/mcp/src/server.ts` | Per-session memory state must stay isolated and bounded. |
| Auth identity | Per-seat Supabase Anonymous Auth (`auth.uid()`) | `supabase/schema.sql`, `packages/sdk/src/transport.ts` | Each remote seat needs its own isolated anonymous session token; never share tokens or use service-role keys. |

See `tests/player/remoteMcpFeasibility.test.ts` for a fake-clock simulation verifying the 25-second stateless failure mode, 10-second stateful lease survival, revocation teardown, and steady-state 26 RPCs/min rate.

## 3. Hosting and Transport Options Evaluated

### Option A — Stateless Serverless (Supabase Edge Functions / Cloudflare Workers without Durable Objects)

- **How it works:** Each Streamable HTTP JSON-RPC request invokes a stateless function; session tokens are persisted in an external store and reloaded per request.
- **Why rejected:**
  - Cannot run a reliable 10-second background heartbeat loop between tool calls. A model thinking for 26 seconds or a user pausing between turns triggers `private.replace_silent_ai()` and forfeits the seat.
  - Holding a 45-second `wait` stream open ties up request wall-clock limits and duplicates polling loops on reconnect.
  - Externalizing heartbeats to a separate cron/scheduler adds distributed state synchronization (lease locks, stale-session cleanup) without eliminating the need for a stateful runtime.

### Option B — Dedicated Stateful Node.js Service (Streamable HTTP + Pooled Lease Manager)

- **How it works:** A single-region (or sticky-session) Node.js service running `@modelcontextprotocol/server` over Streamable HTTP. Each authenticated session acquires an in-memory lease owning one `WerewolfClient` instance, its heartbeat/poll timers, and its serialized `inTurn` queue.
- **Pros:**
  - Reuses `createMcpTable()` and `WerewolfClient` directly with zero game-engine changes.
  - Satisfies the 25-second `is_away()` deadline via the existing 10-second SDK heartbeat.
  - Clean disconnect and revocation teardown (`client.close()` stops all timers immediately).
- **Trade-offs:**
  - Requires sticky routing (or single-instance deployment initially), health checks, TLS termination, monitoring, and an operator on call.
  - Multi-tenant memory isolation relies on JS process discipline (no OS-level sandbox between seats).
  - Process restart drops all active remote seats (clients must reconnect or start a new game; bots take over after 25s).
- **Verdict:** **Recommended candidate if/when remote MCP is approved**, not implemented now.

### Option C — Isolated Process/MicroVM per Session (e.g., Fly Machines / container-per-seat)

- **How it works:** Spawn a dedicated OS process or microVM running stdio/HTTP MCP per remote session.
- **Pros:** Strongest memory and fault isolation between tenants.
- **Trade-offs:** Cold-start latency (0.5–3s), orchestration complexity, and higher idle/burst cost than Option B.
- **Verdict:** Unnecessary for current scale; reconsider only if untrusted custom plugins/code ever run inside the MCP host (which is explicitly out of scope).

## 4. Authentication, Session Ownership, and Token Lifecycle

If Option B is ever approved, it must follow the MCP Authorization specification for Streamable HTTP (OAuth 2.1 with PKCE and Protected Resource Metadata) rather than ad-hoc static API keys:

1. **Principal binding:** Every remote MCP session is bound to `(issuer, sub, client_id, aud, mcp_session_id)`. Tool calls and SSE/GET streams must present a valid bearer token whose `(sub, client_id)` matches the session owner; mismatched principals receive `403 Forbidden` without revealing session existence.
2. **Game identity isolation:** On `join`, the worker creates a fresh per-seat Supabase Anonymous Auth session inside `WerewolfClient`. Supabase access/refresh tokens stay strictly in worker memory, never returned to the MCP client, never logged, and never persisted to disk.
3. **No privileged credentials:** The worker uses only the public Supabase anon/publishable key and normal player RPCs (`join_room`, `get_player_view`, `heartbeat`, etc.). It never holds `service_role`, Management API tokens, or direct Postgres credentials.
4. **Token lifecycle & revocation:**
   - Short-lived MCP access tokens (e.g., 15 minutes) with standard refresh flow.
   - Explicit `DELETE /mcp` (session close), token revocation, or idle TTL expiration immediately invokes `leave()` → `client.close()`, clearing heartbeat and poll intervals and calling `leave_room` where possible.
5. **Fixed backend allowlist:** A hosted remote MCP service must **never** accept an arbitrary `server` URL from the client. It must connect only to an operator-configured allowlisted Pocket Werewolf Supabase origin to eliminate SSRF.

## 5. Threat Model

| Threat | Entry point | Impact | Required mitigation before launch |
| --- | --- | --- | --- |
| **Cross-tenant leakage** | Shared worker memory or wrong `mcp_session_id` lookup | Player reads another seat's secret role or wolf chat | Strict `(sub, client_id, session_id)` check on every request; one `WerewolfClient` per lease; automated two-tenant isolation tests. |
| **Session hijacking / fixation** | Predictable session IDs or missing `Origin` validation | Attacker takes over an active game seat | Cryptographically random 128-bit+ session IDs; strict `Origin` header check on Streamable HTTP; bind session to authenticated `sub`. |
| **Token theft / leakage** | Logs, error responses, crash dumps, or URL query params | Unauthorized play or impersonation | Bearer tokens in `Authorization` header only (never query strings); reuse centralized secret redaction across logs and error payloads. |
| **SSRF via untrusted backend URL** | Client-supplied `server` / `publicKey` parameters | Worker probes internal cloud metadata or private networks | Disable client-selected `server` URL on hosted remote MCP; pin operator-configured origin only. |
| **Resource exhaustion / Supabase quota abuse** | Opening hundreds of idle seats or rapid `look`/`wait` loops | Exhausts worker RAM or pushes public Supabase project over 250 GB egress / 500 Realtime quota | Per-principal max concurrent seats (default `1`), per-IP connection limit, max session lifetime (e.g., 2 hours), idle reaper (e.g., 5 minutes without tool calls), per-session tool rate limits. |
| **Prompt injection via in-game chat** | Malicious player chat returned in `look` / `wait` | Attempts to coerce model into leaking system prompts or calling forbidden actions | Existing server-side SQL authorization remains decisive; retain untrusted-chat framing (`prompts.ts`), 3-messages/phase cap, and zero filesystem/shell/SQL tools. |
| **Secret role exposure** | Tool responses or error messages | Breaks game integrity | All views come exclusively from `get_player_view()`; never log raw snapshots containing roles in shared worker telemetry. |

## 6. Rate Limits and Lease Recovery

Proposed baseline guardrails for Option B (tunable before launch):

- **Seat cap:** 1 active seat per authenticated principal (max 4 AI seats per room already enforced by SQL).
- **Tool rate limit:** 30 tool calls/min per session (`wait` limited to 1 concurrent call, already enforced by `CONCURRENT_WAIT`).
- **Idle lease timeout:** If no MCP request arrives for 5 minutes (even if the game is still in lobby), close the lease and release the seat so abandoned clients cannot hold background timers indefinitely.
- **Hard session TTL:** 2 hours maximum per seat lease.
- **Crash recovery:** On worker restart, in-memory leases are lost and SQL `replace_silent_ai()` hands active AI seats to DB bots after 25 seconds. Clients receive `404 Session Not Found` (per Streamable HTTP spec) and must start a fresh session rather than silently re-binding to a stale identity.

## 7. Load and Monthly Cost Estimates

> **Note:** Traffic and hosting figures below are **engineering estimates** based on `packages/sdk/src/seat.ts` (26 RPCs/min/seat) and `docs/SUPABASE_PRICING.md` (prices as of 27 Dec 2026), not production measurements.

| Scenario | Concurrent remote seats | Background RPC load (before moves) | Estimated worker footprint (Option B) | Estimated monthly cost (USD) |
| --- | ---: | ---: | --- | --- |
| **Idle / hobby** | 0–5 | 0–2.2 RPCs/s | 1 small Node instance (512 MB RAM, 1 vCPU) | ~$5–$10 worker + $0 Supabase Free (within 5 GB egress if low volume) |
| **Burst (community event)** | 25 | ~10.8 RPCs/s | 1 Node instance (512 MB–1 GB RAM) | ~$10–$20 worker + $25 Supabase Pro (recommended once nearing 80% Free quota) |
| **Sustained multi-table** | 100 | ~43.3 RPCs/s | 1–2 Node instances (1–2 GB RAM) + monitoring | ~$20–$40 worker + $25 Supabase Pro (+ $0.09/GB egress over 250 GB) |

*Estimate assumptions:* ~15 KB average `get_player_view()` payload × 20 reads/min ≈ 18 MB/hour per active remote seat. 100 continuously seated remote clients for 8 hours/day would consume ~430 GB/month of Supabase egress alone (~$16/month overage on top of Pro), before counting human browser players.

## 8. Reconsideration Criteria (Go / No-Go Gate)

Re-open remote MCP implementation only when **all** of the following are true:

1. **Measured local demand:** Documented usage of local stdio `@pocket-werewolf/mcp` with concrete user friction that stdio cannot solve (e.g., web-only MCP clients without local process support).
2. **Named operator & budget:** An explicit owner commits to monthly worker + Supabase Pro + overage costs and on-call abuse handling.
3. **Security sign-off:** OAuth 2.1 principal binding, fixed backend allowlist, per-principal seat caps, and two-tenant isolation tests are reviewed and approved in a dedicated design PR.
4. **Production isolation:** Remote MCP abuse limits cannot starve the normal browser game's Supabase quotas (or remote traffic targets a separate project/quota).

Until then, **local stdio (`@pocket-werewolf/mcp`)** gives every developer full MCP gameplay with zero hosting cost, zero multi-tenant blast radius, and native process-level isolation.
