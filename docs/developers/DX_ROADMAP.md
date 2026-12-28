# Developer Ecosystem Track

**DX-00 through DX-10 complete (`0.1.0-next.0` published on npm under [`@pocket-werewolf`](https://www.npmjs.com/org/pocket-werewolf)).** The workspaces ([SDK](../../packages/sdk/README.md), [CLI](../../packages/cli/README.md), [MCP](../../packages/mcp/README.md)) provide `WerewolfClient`, `pocket-werewolf` (`serve`, `doctor`, `play`, `ai join`, `ai new`, `ai arena`, `mcp config`), and `pocket-werewolf-mcp` (stdio), published via OIDC Trusted Publishing (`.github/workflows/packages-publish.yml`) and verified outside the checkout across Linux, macOS, and Windows. Remote MCP (DX-08) is [deferred](ADR_REMOTE_MCP.md). The main game and its [playtest priorities](../../ROADMAP.md) keep their current release path.

| Review | Decision |
| --- | --- |
| [Evidence and baseline](DX_AUDIT.md) | Reuse the existing player, rules and local adapter. Keep Supabase as the production reference. |
| [Package and release decisions](ARCHITECTURE.md) | Keep the root private. Use one Node ESM SDK and two thin consumers. Include local assets only in the CLI. |
| [Proposed contracts and threats](CONTRACTS.md) | Approve local stdio, an ephemeral loopback game after hardening and offline-first experiments. Keep management writes and remote operation separate. |

The first proof is one MCP client playing from an installed tarball with the source checkout unavailable. The second is a developer opening a local game from a clean directory. Package names, public releases, paid experiments, hosted infrastructure, game rules and database privileges each require their own authorization when relevant.

## Delivery order

Effort is a planning estimate in engineer-days for one experienced contributor. It excludes external approvals, provider bills, human play evenings and registry delays. Each stage includes documentation, risk tests and rollback. Use focused branches as work starts. Keep the browser, root scripts and SQL unchanged in behavior. No stage here requires a rules migration.

### DX-00 · Discovery, 2–4 days estimated

- Scope includes repository, main and PR inspection, developer paths, packaging evidence, baseline, alternatives, isolation requirements and release plan. No prerequisites beyond checkout and access to history.
- Files are these four developer documents and the root roadmap. No runtime API, authorization, identity, deployment or consumer migration changes.
- Acceptance requires a traceable snapshot, measured checks, stated gaps, options, compatibility, threat model and decision request. See [audit](DX_AUDIT.md). Docker was unavailable locally. Main CI provides separate stack evidence.
- The owner approved DX-01 after this review. The original audit records the pre-workspace baseline.

### DX-01 · Packaging pilot, 3–5 days

- The root private package owns the npm lockfile and app scripts. DX-01 adds a single private SDK workspace. Its provisional export exposes the installed package version. The app, SQL and Release Please retain their existing responsibilities.
- Check npm workspace name collisions, lock churn, ambient files and unpublished edges. Rehearse the [release gates](ARCHITECTURE.md#distribution-gates) with synthetic consumers, a relocated SQL fixture and a tiny typed import. Confirm namespace control separately.
- Accept when clean npm ci, root checks, both builds, pack inventory, installed ESM and TS consumption from a spaced Unicode path pass without a checkout at runtime. Block cross-workspace source imports and forbidden assets. No registry write.
- Revert workspace and CI diff together. The pilot proves packaging mechanics only.

### DX-02 · Typed seat, 8–13 days

- Requires DX-01. Factor per-seat auth, RPC injection, view projection, timer lifecycle, action outcomes and errors from `src/lib/supabase.ts`, services, phone storage and `scripts/player` into SDK and shared sources. Keep browser adapters and text wrappers. Public candidate is the [seat contract](CONTRACTS.md#seat-sdk).
- Characterize current play first. Test two simultaneous rooms and endpoints, multiple AI seats, masked roles, network loss, late replies, phase races, aborted waits, host handoff, takeover, old schema and cleanup. Run contract fixtures against PGlite and Supabase. Compare browser paths before and after.
- Accept when a standalone TypeScript consumer joins, reads, acts, waits and closes without Vite, globals, React or second rules. Prove no mixed identities, stale writes or leaked timers. Leave browser SDK support and exactly-once actions out of scope.
- Switch wrappers incrementally. Revert the adapter wiring on divergence. First SDK preview candidate follows compatibility and DX-09 gates.

### DX-05 · Installed MCP, 3–5 days

- Requires DX-02. Adapt `scripts/mcp.mjs`, `scripts/player/mcp.ts`, config and prompts into `packages/mcp`. Preserve tool names and readers. Add schemas, typed failures, bounded buffers, cancellation, shutdown and server-version reporting. Retain the old launch path.
- Test two isolated processes, protocol negotiation and discovery, invite join, refused action, concurrent waits, phase limits, prompt attacks, EOF, cancellation, malformed input, dropped backend and child exit. Pin and record actual client versions. No HTTP or listing.
- Accept when an installed child outside the repo can join, look, move, wait and leave, with protocol-only stdout under failure. Test launcher paths with spaces on all supported systems. Revert the wrapper to source if compatibility fails. First external integration candidate pairs SDK and MCP after DX-09.

### DX-03 · CLI, 4–7 days

- Requires DX-02. Reuse the player adapter, MCP config printer and doctor in `packages/cli`. Implement version, help, play, doctor and config with [terminal contracts](CONTRACTS.md#terminal-contract). Preserve source setup. No management writes, LAN or privileged tools.
- Compare legacy shell examples and pipe output. Snapshot help, exit codes and JSON. Exercise offline doctor, incompatible schema, environment conflicts, closed stdin, non-TTY password handling, cancellation, restrictive directories and canary redaction.
- Accept a clean installed play against the existing local game with zero config, an actionable doctor failure and a parseable pinned client configuration. CLI preview eligible after distribution gates. Roll back delegation per command and keep repository scripts.

### DX-04 · Local game, 8–14 days

- Requires DX-03 and a security review. Share bootstrap between `tests/supabase/testDb.ts` and `scripts/localSupabase.ts`. Adapt `vite.local.config.ts` and the CLI build for packaged HTML, SQL, WASM and a hardened loopback listener. Add `serve` only for disposable rooms.
- Test tarball from an empty directory, missing data files, two browser identities plus terminal, realtime and fallback, private actions, wrong origin, malformed traffic, stale auth, busy ports, signals and restart. Verify hosted builds and Vite schema reload separately.
- Accept when a clean install reaches a playable lobby without Docker, account or keys, plays a full game, closes all handles and discards rooms on restart. Missing safeguards block this command. Exclude persistence, LAN and production. Withhold the binary feature and retain dev:local on failure. First zero-setup village candidate.

### DX-06 · AI runner, 5–8 days

- Requires DX-02 and DX-03. Adapt `scripts/ai.mjs` and `scripts/player/{ai,model,prompts}.ts` into CLI commands for join and new game. Use existing providers, private key loading and approved data disclosure. Preserve source multi-seat options. Exclude hosted key storage.
- Test fake success, bad keys, invalid or late output, rate limit, cancellation, fallback, phase change, token overshoot, hostile names and independent models. Test host disabled, disclosure, chat caps and takeover in SQL.
- Accept when a fake provider plays to completion, enforced limits stop further scheduling, errors reveal no secrets, and defaults never start a paid call. Keep legacy entry on failure. Runner preview follows privacy and package checks.

### DX-07 · Arena pilot, 9–15 days

- Requires DX-04 and DX-06. Add a private scheduler, fake fixtures, artifact readers and `ai arena` in CLI. Reuse trial, injection and bot helpers. [Run and artifact design](CONTRACTS.md#ai-runner-and-arena) defines the API. Avoid public datasets, deterministic role assignment and hosted evaluation.
- Exercise dry run, valid and invalid agents, one full fake table, bot control, injection fixture, interrupted write, duplicate schedule, provider outage, quota exhaustion, unknown rates and resume. Test artifact schema, permissions, accounting and game-level summaries offline.
- Accept when every scheduled game has a recorded outcome or pending checkpoint, a resumed run skips completed work, failures remain visible, and canaries stay private. Disable scheduling on regression and retain readers and old trial scripts. Internal evaluation preview only. Human feedback remains a separate gate.

### DX-08 · Remote MCP study, 2–4 days (Deferred)

- **Decision record:** [Remote MCP Feasibility ADR](ADR_REMOTE_MCP.md) (**Deferred / Default No-Go**).
- Documented hosting options (stateless serverless rejected due to 25s `private.is_away()` / `private.replace_silent_ai()` deadline; dedicated stateful Node.js lease worker viable if funded), OAuth 2.1 principal binding, fixed backend allowlist (SSRF prevention), threat model, rate limits, lease recovery, and monthly cost scenarios.
- Verified with a fake-clock simulation in `tests/player/remoteMcpFeasibility.test.ts` (25s stateless takeover, 10s stateful lease survival, tenant isolation, revocation teardown, and 26 RPCs/min steady-state load).
- No endpoint, secret provisioning, or public API change. Existing stdio users need no migration. Re-opening requires meeting all Go/No-Go criteria in [ADR_REMOTE_MCP.md](ADR_REMOTE_MCP.md).

### DX-09 · Release qualification, 4–7 days initially (Complete)

- **Implemented:** Cross-OS `Installed Packages` matrix in `.github/workflows/ci-cd.yml` (Linux, macOS, Windows; Node 20.19, 22.12, 24, 26), dormant read-only rehearsal workflow `.github/workflows/packages-release-dry-run.yml`, and [RELEASE_CHECKLIST.md](RELEASE_CHECKLIST.md) (ordered `sdk → mcp → cli` sequence, OIDC Trusted Publishing prerequisites, partial-publication recovery runbook).
- `scripts/verifyPackages.mjs` enforces file allowlists, GPL-3.0 `dist/LICENSE` parity across all three packages, zero lifecycle hooks, transitive dependency isolation (SDK/MCP never pull PGlite/ws/React/Vite), archive size budgets, leaked path/secret hygiene scanning, clean-room installs from a spaced Unicode path, and optional `--report` JSON output.
- `0.1.0-next.0` of all three packages was published on 28 December 2026. Only the manual workflow `packages-publish.yml` can publish, in the protected `npm-publish` environment. It is a dry run unless someone turns that off.

### DX-10 · Developer guide, 3–5 days (Complete)

- Synced [README.md](../../README.md) (preserving Play-first), [docs/DEVELOPMENT.md](../DEVELOPMENT.md#developer-packages-sdk-cli-mcp-and-arena), [packages/cli/README.md](../../packages/cli/README.md), [packages/mcp/README.md](../../packages/mcp/README.md), [packages/sdk/README.md](../../packages/sdk/README.md), [RELEASE_CHECKLIST.md](RELEASE_CHECKLIST.md), and [ADR_REMOTE_MCP.md](ADR_REMOTE_MCP.md) with the implemented workspaces, CLI subcommands (`serve`, `doctor`, `play`, `ai join`, `ai new`, `ai arena`, `mcp config`), stdio MCP server, and isolated tarball verification commands.
- No new runtime code, tracking, or public publication. Normal players continue to open the browser game with zero developer setup.

### DX-11 · Later investigations

- After a stable pilot and observed demand, spend 1–3 days per feasibility study. Assess persistence, private LAN, Docker and GHCR, registry listings, Homebrew, completions, Python, replay, tournaments, public datasets, visualization and remote MCP separately.
- Each study needs a use case, cost, owner, trust boundary, compatibility and migration plan, isolated test, rollback and written go/no-go in docs. No new commands, artifacts outside the checkout, persistent data or network services by default. Retire rejected studies. Implementation estimates follow evidence.

## Merge and rollback discipline

Keep each change reviewable, with one conventional commit per coherent change. Record motivation, behavior, dependencies, public surface, migration, security impact, commands, limitations and rollback in the PR. Review the [existing workflow matrix](ARCHITECTURE.md#existing-workflows-and-migration-tests) before merging. No changes to release manifests by hand. Keep deployment, publishing, paid services, remote hosting and material contract changes behind their separate approvals.

What comes next is under [DX-11](#dx-11--later-investigations). Each new version needs a decision of its own, see the [release checklist](RELEASE_CHECKLIST.md).
