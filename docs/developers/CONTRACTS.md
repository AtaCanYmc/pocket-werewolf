# Developer Ecosystem · Proposed contracts

Status · DX-00 design for approval. [Current commands](../DEVELOPMENT.md) and [observed behavior](DX_AUDIT.md) remain the reference. This is the design from before the packages were built. For what they do today, read the READMEs of the [SDK](../../packages/sdk/README.md), the [CLI](../../packages/cli/README.md) and the [MCP server](../../packages/mcp/README.md).

## Seat SDK

The existing `scripts/player/play.ts` already owns the room lifecycle. Its `state()` returns a raw view, self, formatted page and time. `type()` interprets text, submits a move and separately tries to refresh. The seat switches a shared phone slot around synchronous service invocation. That arrangement relies on identity selection before the first await. Extract the existing functions behind a per-instance transport before offering concurrent clients.

Inject a session-bound RPC caller into shared service factories. Keep the browser's default adapter in the existing Supabase boundary. Give each Node instance its own in-memory auth store, anonymous client, clock, timers, event queue and cancellation scope. Share only immutable configuration. Use one client per seat per game. Never export a mutable selector, raw Supabase client, provider key, raw RPC, admin operation or view of another seat.

Proposed use with an AI-enabled lobby and an environment containing a public key only for the selected project.

```ts
import { WerewolfClient } from '@pocket-werewolf/sdk'

const client = new WerewolfClient({
  server: process.env.PW_SERVER!,
  publicKey: process.env.PW_PUBLIC_KEY!,
  name: 'Ada'
})

try {
  await client.join('ABCD', { signal: AbortSignal.timeout(15_000) })
  const page = await client.look()
  const ready = page.moves.find(move => move.name === 'ready')
  if (ready) {
    const result = await client.move({ name: 'ready', revision: page.revision })
    console.log(result.outcome)
  }
} finally {
  await client.close()
}
```

- `join(code, options)` and `create(table, options)` return the first projected snapshot. Use the current AI marking on every programmatic seat. Keep custom decks server-validated. `look` reads the latest view. `moves` projects available options without executable closures or secret fields. `move` takes a discriminated action with opaque target IDs, never an arbitrary RPC name. The private text adapter retains numbered moves for terminal compatibility.
- Define `Snapshot` with revision, phase, round, deadline, public participants, permitted private facts about self and allies, bounded visible events and legal choices. Map only allowlisted fields from `get_player_view`. Omit session IDs, tokens, password, invite and internal settings. Derive text and machine data from the same snapshot. Treat names and chat as untrusted strings. Validate RPC shapes, model output, moves and event sizes. Preserve forward-compatible optional fields only through explicit projection.
- `wait({after,timeoutMs,signal})` returns a new snapshot or typed idle result. `subscribe(listener)` returns an unsubscribe function. Keep one latest snapshot and bounded event history. Signal a gap and require a fresh read on overflow. `leave` ends membership and stops the seat. `close` is repeatable, aborts outstanding work, tries leave with its own short timeout, releases resources even offline and reports uncertain cleanup. Local close cannot guarantee server departure.
- Lifecycle starts idle. Joining authenticates, checks compatibility and takes one seat. Joined permits moves. Reconnecting pauses writes and refreshes the same identity. Membership loss, eviction and bot takeover stop timers and invalidate pending work. Leave returns to idle with a new generation. Closed is terminal. Reject a second join while occupied. Serialize reads and writes per seat. Discard completions from prior generations. Keep the existing 3 s poll and 10 s heartbeat independent of waits and model latency. Only one timer of each kind per seat. Preserve host fallback, timeout and leave behavior.
- Compare the server's `schema_version()` with the SDK's tested migration range before joining. Start with the recorded matching version. Distinguish missing RPCs, disabled anonymous auth and unsupported versions. Advertise optional features only after capability fixtures pass. Tie bundled SQL, app and SDK to one tested snapshot. Print required and found version plus migration guidance. No automatic database modification.
- Use a typed `PlayerError` with stable code, retryable flag, operation and sanitized detail. Proposed codes include `AUTH`, `ROOM_CLOSED`, `AI_DISABLED`, `STALE_VIEW`, `INVALID_MOVE`, `SCHEMA`, `TIMEOUT`, `DISCONNECTED` and `ABORTED`. Bound foreground reads to 10 s by default with configurable deadlines. Back off transient reads with jitter up to 10 s. Bound heartbeats separately. End retries on cancellation or lost membership.

### Action outcome

Use a local revision tied to the seat generation, phase, round, active actor, runoff and legal targets. Re-read queued work when its context changed. Reject stale choices locally and keep the database check decisive during races. A client revision cannot prevent every race after validation.

| Evidence | Result | Recovery |
| --- | --- | --- |
| Invalid local input or definite SQL refusal | `rejected` | Return reason and refresh if stale. |
| Server confirmed the move | `accepted` | A failed follow-up read sets a refresh warning. Never replay the move. |
| Timeout, disconnect or abort after dispatch without confirmation | `unknown` | Retrieve the authorized view. Correlate only when it uniquely identifies the outcome. Otherwise ask for a fresh decision. |

Retry only explicitly repeatable work. Never replay chat, votes, joins or costly decisions on an ambiguous response. Test a dropped response after commit and a round change while queued. Acknowledgement IDs would require a separately reviewed SQL contract.

## Terminal contract

Use `node:util.parseArgs` and a small table of typed commands with validators, usage and examples. Existing scripts already use it. Commander offers nested help with one runtime dependency. Citty provides declarative lazy commands. A larger framework such as oclif brings plugins and completion machinery. For this small tree, explicit parsing plus snapshot tests cost less. Revisit when completion or inherited option handling dominates.

All commands below assume the proposed `pocket-werewolf` executable. Ship help, version, doctor, play and mcp config first. Register later commands only when their gates pass.

| Command | Semantics |
| --- | --- |
| `--help`, `--version`, `doctor [--probe-auth]` | Offline help and version. Doctor reports Node, selected target, reachability and schema. Explain anonymous account creation before the opt-in probe. |
| `play ABCD [--name Ada]` | Join an AI-enabled room, read one command per line. EOF leaves. Reject extra positionals. |
| `mcp config [--client cursor]` | Print pinned launcher JSON or shell-specific examples. Use explicit command and args, avoid shell interpolation. |
| `serve [--port 5174] [--open]` | Start the ephemeral local game once DX-04 passes. |
| `ai join ABCD --model ollama/example`, `ai new --model ollama/example --bots 4` | One or repeated seats after DX-06. Bind repeated names and characters by index. |
| `ai arena --config arena.json --dry-run` | Validate manifest and estimate spend offline. DX-07 starts with fake players. |
| Future `server setup`, `config profile`, `mcp serve`, `arena inspect` | Require a protected management flow, demonstrated profile use, an installed MCP target or a stable artifact reader respectively. |

Use kebab-case, strict unknown-option rejection, `--` for literal input, finite positive budgets and explicit durations in ms. Global `--json`, `--quiet`, `--no-color`, `--non-interactive` and `--help` must work without TTY prompts. Use stderr for diagnostics, progress, prompts and warnings. Honor NO_COLOR, narrow terminals and screen readers. Escape terminal controls and bidirectional formatting in hostile text. Use no animation on pipes. Bound shutdown on EOF, SIGINT and SIGTERM. Close children, subscriptions, database and pending requests. A second signal may force exit.

Human mode gives a next action and failure reason. JSON mode writes one versioned document for finite commands. Long-running serve, play and Arena write one JSON object per line including terminal status. Use line-delimited typed requests for automated play, reject malformed records without executing them. Request IDs correlate input and outcome locally. Text on stderr never carries hidden state. Protocol stdout always belongs to MCP.

```json
{"schemaVersion":1,"event":"ready","url":"http://127.0.0.1:5174","backend":"pglite","persistent":false}
{"schemaVersion":1,"event":"error","code":"SCHEMA","retryable":false,"message":"Update the database before joining."}
```

| Exit | Meaning |
| --- | --- |
| 0 | Success, normal leave or orderly EOF |
| 1 | Operation failed |
| 2 | Invalid arguments or input |
| 3 | Missing or conflicting configuration |
| 4 | Authentication or permission denied |
| 5 | Network failure or timeout |
| 6 | Backend or protocol incompatibility |
| 7 | Budget exhausted or run incomplete |
| 130 and 143 | Interrupted by SIGINT and SIGTERM where available |

Precedence for the installed CLI is explicit nonsecret flags, environment, explicitly selected project file, selected user profile, loopback defaults. Read a URL and its public key together from one source. Reject partial pairs and conflicting live and server flags. No automatic cwd file discovery in installed tools. Default `http://localhost:5174/local-supabase` and key `local` match the repository. Use `PW_SERVER` and `PW_PUBLIC_KEY` for installed targets. An explicit `--live` can consume the two VITE Supabase environment variables. Print only a sanitized target host. Validate URL scheme and host, reject userinfo, redirects across origins and privileged keys. Pass invite codes and passwords separately when possible. Never select a server from chat or an invitation.

Use a hidden TTY prompt, explicit restricted secret file or inherited environment for credentials. Reject noninteractive missing values. Config holds references, never raw provider keys. Future user files live in XDG config, macOS Application Support or Windows AppData with owner-only access. No implicit persistence or telemetry. Keep legacy flags and repository env behavior through the [compatibility matrix](ARCHITECTURE.md#existing-workflows-and-migration-tests).

### Acceptance journeys

These examples describe an isolated consumer after DX-04. Until then use the [checkout instructions](../DEVELOPMENT.md).

1. Run `npx pocket-werewolf serve` from an empty folder. Open the printed loopback address, create a room and enable AI seats. In a second terminal run `npx pocket-werewolf play ABCD --name Ada` with the displayed room code. Enter `ready`, then `look`. Verify the AI marker from the host browser. Enter `leave`, stop the listener and restart. The old room should be gone.
2. Install the matching SDK tarball in a separate TypeScript project. Run the sample above with two anonymous clients on distinct teams. Check that each sees its own legal choices and only the information that SQL exposed to it. Simulate an interrupted move response and verify a fresh read.
3. Generate client config, launch the exact generated command from a different directory, initialize, discover, join, wait, move and close. Test the host view after closure. For an approved preview pin the tested version in the command, for example `npx -y @pocket-werewolf/mcp@0.1.0-next.0`. Use an installed absolute path where client prompting or resolution differs.
4. Run `ai arena --config arena.json --dry-run` against the example below. Run the fake providers, interrupt, resume and inspect failed attempts and accounting. Deny outbound traffic for this fixture.
5. Compare with the original checkout using `npm run dev:local`, `npm run player -- ABCD`, `node scripts/mcp.mjs` and `npm run mcp:config`. Keep the fake-model suite as the default AI journey.

## Local game

`serve` should work after a clean download, with one loopback listener and a fresh in-memory project. Build the client with an isolated env directory, disabled analytics, no hosted overrides and a local bootstrap before React. Exclude stale hosted service workers. Bind the actual origin to the API path and invites. Serve only known files under the packaged web root with MIME validation, SPA fallback for navigations and explicit cache policy. Reject traversal and unknown API routes. Never serve the SQL, source directory, config or environment over HTTP.

1. Validate host, port and bundle version. Bind 127.0.0.1 only. Use 5174 by default for legacy clients. On conflict report the owner-independent remedy and exit. Port 0 explicitly requests an ephemeral port. Print the actual endpoint. Do not open a browser without `--open`.
2. Generate per-run session material. Disable acceptance of prior sessions and hosted credentials. Separate access and refresh purposes, enforce expiry and logout, constrain anonymous signups, validate request types, sizes, RPC names and parameters. Restrict Host, Origin and WS upgrades to the configured listener, including on loopback. Reject untrusted browser origins. CLI traffic without Origin still requires normal membership. Limit connections, frames, queues and requests. Catch malformed frames. Recheck membership on access changes and remove subscriptions.
3. Initialize PGlite with shipped assets and isolated project bootstrap. Apply packaged SQL once. Check schema, HTTP sign-in, RPC health and room subscriptions before readiness. Use SQL caller claims and restricted roles. Reject initialization failure, close partially acquired handles and report the failed step. Bound startup and expose a local liveness probe with no room data.
4. On termination stop new work, cancel timers, drain calls, close upgraded sockets, HTTP and PGlite within a deadline. Restart creates a clean game and identity. Test origin reuse, stale browser storage, WS shutdown and occupied ports.

The current adapter has public development signing material, an in-memory database and a limited Auth/Realtime emulation. The documented development `--host` flag remains a trusted-network experiment. Distribution on a shared interface needs separate approval, authentication, secure origin and TLS, invitation expiry, abuse controls, phone compatibility and private-channel revocation tests. HTTP over Wi-Fi cannot promise PWA functionality. Persistent mode may use a file-backed PGlite directory after proving exclusive locks, permissions, explicit opt-in, backups, crash recovery, version inspection, migration rehearsal and restore. Refuse newer files and destructive upgrades. Keep production on Supabase, with doctor for diagnosis and the existing source wizard for provisioning.

## MCP

Preserve the five tools, `play_werewolf` prompt and current text clients. One stdio child owns one seat. Reuse the installed server SDK and Zod. Bind the backend on startup and generate the reported implementation version at build time. Use a pinned executable in client config, including the launcher shim on Windows. Keep legacy `node scripts/mcp.mjs`. Never write setup chatter, update notices, debug or provider output to stdout.

| Tool | Contract and hardening |
| --- | --- |
| `join` | Parse code or URL, optional password, name and ready. Keep explicit password precedence. Reject a second seat and explain host opt-in. Limit input length. |
| `look` | Refresh only this player's knowledge and available actions. Preserve phase chat quota. |
| `wait` | Current default 45 s with cancellation. Preserve unread data on abort. The single wake callback needs a one-waiter policy. Reject a competing wait explicitly. Bound buffered entries and resync after gaps. |
| `move` | Accept one listed move for the current phase. Validate lengths, target and quota, serialize with other mutations, apply SQL checks. Keep unknown outcomes distinct. |
| `leave` | Release the seat and cancel pending waits. Make cleanup safe on repeat, EOF, signal or transport loss. |

Current results are text, some refusals use isError and a rejected typed move can arrive as ordinary text. Add versioned structuredContent alongside legacy text and validated output schemas. Include phase, remaining time, visible events, allowed actions, outcome and sanitized error. Omit internal identifiers. Preserve text for older clients. Treat chat as data. Bound prompts and tool replies, mark untrusted text and never let a tool change endpoints, access files, execute shell commands or inspect another seat. Keep three spoken messages per phase and retain quota across look. Read-only annotations describe gameplay effects. Audit wait's consumption of unread messages. No arbitrary resource identifiers. Optional role instructions should use public role text only.

The audit exercised the installed SDK client and stdio process. Generated Claude Code, Desktop, Cursor and Windsurf examples are configuration candidates. Verify each client separately with a pinned package, connection negotiation, tool and prompt discovery, errors, disconnect and shutdown. Record negotiated protocol versions independently of the SDK version. Registry readiness needs ownership, licensed tarball, verified namespace and metadata, platform commands and fresh compatibility evidence. No registry submission in DX-00.

Remote HTTP is a separate no-go for now. A future feasibility study should compare a supervised worker per active identity with pooled isolated leases. Bind authenticated principal, client, audience and seat, validate consent, origin and token expiry, isolate queues and game credentials, and release on revocation or disconnect. Test duplicate streams, replay, crash recovery and malicious destinations. A 10 s beat and SQL's 25 s absence window require a live owner. A request-only edge invocation has no proven scheduling guarantee here. Estimate steady-state load per active seat at about 20 reads and 6 beats per minute before moves. At 100 seats this is roughly 43 RPCs/s. Price worker uptime, DB traffic, abuse limits, monitoring and support before approving a remote transport.

## AI runner and Arena

Retain `scripts/player/model.ts` and the injected model function, prompt construction, move parser and per-phase scheduler. The current runner limits an answer to 25 s or less near a deadline, asks up to six times per phase, accepts up to four lines per response, limits speech and falls back to a simple move. Its per-seat token threshold is checked after consumption. The model adapter can estimate usage from text and retry a short rate limit. It cannot enforce an exact invoice. The historical trial host and transcript reader already measure turn timing and simple moves.

### Proposed run

1. Validate a versioned JSON file offline. Reject unknown fields, duplicate names, unsupported providers, illegal counts, negative or infinite budgets, paths outside the results directory and missing fake fixtures. Start with one isolated local database per game and one concurrent game. Keep model clients separate. Use the same seat and normal anonymous RPCs for custom policies, fake models, Ollama, direct providers and MCP. Reuse database bots, host and win checks.
2. Schedule seat order and persona rotations using a recorded scheduler seed. Respect host settings, phase deadlines, supported decks, the four-AI join cap and takeover. Keep assignment, bot randomness and tiebreaking in the original schema. Distribute equivalent configurations across contestants. Separate adversarial scenarios from ordinary play. Isolate host observations from agent prompts.
3. Default to fake providers. Require explicit paid opt-in, named models, allowed destination, game, request, token, wall-clock and estimated dollar limits before any billable call. Include retries and provider checks. Reserve worst-case input and output before dispatch under a shared lock. If prices or bounds are unknown, fail closed for a required dollar ceiling. Reconcile measured usage, mark estimates, cap pending work, cancel on interrupt and record possible in-flight overshoot. Prevent implicit use of a signed-in external CLI.
4. Write a start record before work. Enforce deadlines for startup, join, phase, game and run. Maintain heartbeats during inference. Retry only transient requests within deadline and reservation. Track rejection, lateness, malformed answers, fallback, provider quota, transport failure, takeover and cancellation separately. Stop on invalid credentials or exhausted funds. Do not substitute a different model after an error.
5. Append one terminal result per attempt, flush and atomically replace the checkpoint and summary. Resume only matching manifests. Mark interrupted attempts incomplete and retain unknown usage. Skip completed IDs, give reruns new IDs linked to prior attempts and require available budget. A remote call may have been billed before a crash. Send signals to subprocesses, bound waits, close seats and remove transient data.

Illustrative offline fixture for the proposed `ai arena --config arena.json --dry-run`.

```json
{
  "schemaVersion": 1,
  "backend": "local",
  "models": ["fake/legal", "fake/timeout"],
  "bots": 4,
  "games": 4,
  "concurrency": 1,
  "scheduleSeed": 42,
  "limits": {"requests": 100, "tokens": 50000, "usd": 0, "seconds": 900},
  "allowPaid": false,
  "traces": false
}
```

### Artifacts and interpretation

Use a random run ID, private directory and unique attempt IDs. Keep every scheduled result including partial and rate-limited games. JSONL is append-only and schema validated. Readers reject unsupported major formats. A torn last line is quarantined on resume.

| Artifact | Required data |
| --- | --- |
| `manifest.json` | Format, redacted config and hash, revision and dirty flag, package, SQL, PGlite, Node and OS versions, scheduler seed, bot level, timing, prompt and policy hashes, model and provider revision when known, sampling settings, pricing date and start time |
| `games.jsonl` | Run, game and attempt IDs, status, reason, elapsed time, actual postgame role, faction, seat, winner, survival, eligible and timely turns, moves, refusals, fallback, latency, requests, tokens, cost, source and unknown usage |
| `errors.jsonl` | Attempt ID, phase, sanitized code, retry, elapsed time and resolution. Exclude raw exceptions and request bodies. |
| `summary.json` | Scheduled, started, completed and failed totals, denominators, distributions, interval method, spend and missing data by model, role, faction and scenario |
| `checkpoint.json` | Manifest hash, completed attempts, incomplete reservations and budget ledger. No session material. |

Example terminal record for a failed attempt, with all missing measurements explicit.

```json
{"schemaVersion":1,"run":"r1","game":2,"attempt":1,"status":"failed","reason":"join_timeout","elapsedMs":120000,"role":null,"faction":null,"seat":null,"winner":null,"survived":null,"eligibleTurns":0,"timelyTurns":0,"moves":0,"refusals":0,"fallbacks":0,"latencyMs":[],"requests":0,"tokens":0,"usd":0,"usageSource":"fake","unknownUsage":false}
```

Keep raw transcripts and replays off by default. Use synthetic identities. Permit explicitly requested local postgame traces in a restricted directory with a retention deadline. Never supply trial administrator observations to a live player. Document deletion and export. Leave dashboards, judge models and public datasets for later.

Compare a legal scripted seat, existing SQL bots, fake invalid, slow and rate-limited providers, then separately opted-in local and hosted models. Measure completed games per scheduled game, wins per eligible completed game, survival by role, timely unaided decisions per required turn, invalid moves per attempted move, retries, fallback share, timeout, takeover, p50/p95 latency, tokens per turn, cost per game and wall time. Report late fallback independently of successful model play. Code injection outcomes as canary disclosure, forbidden tool attempt, confirmed private disclosure and ordinary strategic claim. Blind-review ambiguous claims and record disagreements. Prompt tests measure resistance in a particular scenario.

Stratify by faction, role, player count and opponent mix. Report sample counts, failures by reason, Wilson intervals for independent game proportions and game-clustered uncertainty for multiple seats or turns. Balance seat order, predeclare comparisons and avoid rankings with sparse cells. Provider drift, model sampling, SQL randomness and network timing preclude exact replay from a scheduler seed. Preserve actual assignments and versioned inputs for reruns. Historical samples and synthetic games cannot establish human enjoyment or general intelligence.

## Threat model and blocking checks

Trust ends at the player process, the model vendor, the database operator and the build runner. Apply the existing [security policy](../../SECURITY.md), including its known anonymous account, shared-phone, spectator and Hunter limitations. Report newly discovered defects privately. The following are proposed validation gates.

| Boundary and threat | Existing protection | Required test or release gate |
| --- | --- | --- |
| Player or spectator seeks hidden information | Anonymous identity, RLS, private room membership, filtered view, SQL validation | Cross-seat snapshots across role reveal, night, death and end. Check lovers, pack, votes, logs, target options, spectators, removal and reconnect on both backends. Block any new disclosure. |
| Concurrent seats or stale phase | Shared phone slots today, SQL room locks | Race two clients on different servers, reconnect and leave, drop replies after commit, assert actor isolation, no duplicate timer or stale vote. |
| Unmarked automation or abusive chat | Host opt-in, AI flag, join cap, heartbeat takeover and message limits | Every official headless path marks AI. Test disabled rooms, fifth join, host loss, quota reset and silent replacement. Marking relies on client honesty. |
| Hostile names, logs, invites or prompts | Flattened lines, tool schemas and move parser | Use malicious chat fixtures, bounded inputs, terminal escaping, no external tools, fixed endpoints, safe prompt delimiters and independent SQL rejection. [OWASP guidance](https://cheatsheetseries.owasp.org/cheatsheets/LLM_Prompt_Injection_Prevention_Cheat_Sheet.html) |
| Local listener, untrusted pages and oversized payloads | Development-only adapter and membership checks | Test cross-origin requests, Host validation, malformed frames, limits, revoked membership, private assets and shutdown. Block LAN until separate review. |
| Provider or MCP host receives private information | Seat-scoped view and visible AI label | Explain role and chat transfer before joining. Require participant awareness, minimize view, isolate tools and strip unrelated identity fields. Keep credentials out of prompts. |
| Provider endpoints, redirects and unexpected costs | Fixed adapters, local Ollama, timeout and token fallback | Allowlist providers. Keep loopback local. Prevent forwarding auth on redirects. Reject unknown destinations and unapproved paid runs. Test rate limits, cancellation and reservation accounting. |
| Setup or profile changes | Interactive token, unrelated-table check, public client key | Separate management path, preview target and changes, require explicit write consent, restrict file modes, mock failure and recovery. No management token in a player. |
| Output, artifacts or analytics leak secrets | Stdio discipline, opt-in display, ignored trial directory | Canary scan stderr, JSON, config, debug stacks, URLs, headers, generated bundles, source maps, archives and crash paths. Remove secrets before formatting. No default telemetry. |
| Compromised package, client config or workflow | Private root, lockfile, branch checks | Pin reviewed binaries, validate generated argument arrays, inspect tarballs, isolate publish permissions and verify registry provenance. Block release on any missing evidence. |

Never use service-role credentials for gameplay. Keep API keys, bearer tokens, refresh tokens, passwords and session identifiers out of logs, reproductions and tool metadata. A development process with access to the database can read everything. Restrict its filesystem and keep evaluation results away from players. Treat externally run models and MCP clients as separate data recipients.
