# DX-00 · Developer ecosystem audit

**Decision requested.** Extract the existing headless seat once. Prove it with an installed stdio MCP server before distributing the heavier local game. Keep the web app at the root and all game decisions in Postgres.

- [Design decisions, package graph and release plan](ARCHITECTURE.md)
- [Proposed interfaces, security boundaries and Arena design](CONTRACTS.md)
- [Developer Ecosystem Track and approval gate](DX_ROADMAP.md)

Only this audit and the roadmap link are delivered. Examples of installed products in the design documents describe candidates. For commands that work today see the [development guide](../DEVELOPMENT.md).

## Snapshot

Verified against `git ls-remote --heads origin`, GitHub PR history and the clean checkout before editing. The configured origin and README identify the repository. This audit follows the checked-out origin. No production endpoint was probed.

- Local `main`, `origin/main` and remote `main` agreed at `054f5836e979ec76f073fa52b6095fd9e5e147fa` (#316). Audit branch `codex/dx00-architecture-audit`. The other remote head was the release-please branch. Local branches also included a security fix branch.
- Root manifest, release manifest and latest tag agree on **2.24.0**, 10 commits behind the audited tip. Earlier tags include 2.23.0 and 2.22.0. The only open PR was #307 for 2.25.0. Recent merges covered AI marking and takeover (#312), injection trials (#311), MCP invitations and config (#313), storage, quotas and takeover (#314), lobby invitation copy (#315), then quota and room creation hardening (#316).
- Private ESM root, npm lockfile v3, no workspace distribution, package exports or installed binaries. Node `^20.19.0 || >=22.12.0`, CI Node 22. Lockfile snapshot includes React 19.3.1, Vite 8.4.5, TypeScript 6.0.3, Supabase JS 2.121.0, PGlite 0.6.4, ws 8.23.4, MCP client 2.6.0, MCP server 2.6.0, Zod 4.6.7. Schema `20261228140000`.
- [Architecture](../../ARCHITECTURE.md), [development](../DEVELOPMENT.md), [deployment](../DEPLOYMENT.md), [security policy](../../SECURITY.md), [contribution rules](../../CONTRIBUTING.md), AGENTS.md and CLAUDE.md establish the existing contracts. The root roadmap still requires human play evidence. Its reported Groq and Claude games are historical observations. They were not repeated here.
- GitHub Actions uses npm ci, lint, test typechecking, coverage and both builds. A separate job exercises local Supabase and Playwright. Lighthouse is advisory. The main pipeline checks the live schema before deploy, then ships the game to Cloudflare and the site to Pages. Release Please owns the root changelog and version. Dependabot groups npm updates with a cooldown and automates eligible minor/patch merges. Preserve conventional commits and existing checks.

## How a move reaches the database

| Caller | Runtime path | Mechanism |
| --- | --- | --- |
| Browser | `src/main.tsx`, GameContext, room and phase hooks, `src/services/gameEngine.ts` barrel | React state, anonymous session, room change notifications and polling, then a fresh player view |
| Terminal | `scripts/player.mjs`, `scripts/player/load.mjs`, `play.ts`, `moves.ts`, `describe.ts` | Readline serializes input. The seat joins or creates, presents available actions, polls every 3 s, beats every 10 s, backs up expiry and claims an absent host. |
| MCP | `scripts/mcp.mjs`, loader, `scripts/player/mcp.ts`, prompts, same seat | Node stdio, SDK server, Zod and one serialized seat per process |
| Direct model | `scripts/ai.mjs`, loader, `model.ts`, `ai.ts`, prompts, same seat | Provider check, per-seat context, filtered text moves, deadlines and fallback |
| Hosted | Shared services, `src/lib/supabase.ts`, Supabase JS | Anonymous Auth, RPC and private room updates. The headless player polls independently of browser subscriptions. |
| Local | `vite.local.config.ts`, `scripts/localSupabase.ts`, `tests/supabase/testDb.ts`, PGlite | Vite injects the origin, mounts HTTP, forwards upgrades, watches SQL and closes the database. The adapter implements a subset of Auth, RPC and room notifications. |
| Both databases | `supabase/schema.sql`, hosted migrations, `src/config/schemaVersion.ts` | The same SQL checks identity, room, phase, role and targets. `get_player_view` filters secrets. A room update signals clients to read again. |

The browser and headless player share the RPC functions. The browser uses hooks and private room subscriptions. The seat manages timers and translates moves for its current view. Move suggestions can drift from the UI. Only a successful RPC establishes an accepted action.

### Current enforcement and gaps

- The headless seat requests the AI flag at both creation and join. The SQL creation path enables AI for an AI-created table. In a human lobby the host controls admission and the join function caps marked seats at four. A program can still present itself as an ordinary human client. SDK examples must mark automation. The control cannot identify every automated client.
- A browser can store multiple guest sessions. Node emulates that storage in memory. Slot selection is shared across callbacks, so a future transport must capture endpoint and auth before asynchronous work. Passing the existing same-room model test proves a narrower property than safely multiplexing arbitrary clients.
- The local adapter introspects public functions, binds named arguments and sets claims and the caller role inside a transaction. It checks private socket membership on join. Its development credentials, auth subset and listener lifetime make it unsuitable for untrusted users. Supabase remains the authority for Realtime policy, concurrent requests, anonymous Auth and scheduled cleanup.
- The MCP process handles leave on signals and input closure. The current queue serializes mutations. Its single notification callback, pending wait, unread messages and fixed protocol text need concurrency and bounded-memory tests. Player text and AI prompts depend on English phrasing. Avoid interpreting translated error prose as a permanent API.
- The [privacy policy in the app](../../site/privacy.ts) and host controls matter before any chat leaves the process. Existing evaluation scripts can store role-specific output and model transcripts. A local PGlite game can still send data to a remote model.

## Runtime and packaging evidence

| Entry or component | Dependencies and assumptions | Readiness |
| --- | --- | --- |
| `mcp:config` | `scripts/mcpConfig.mjs` uses Node URL and argument helpers, generates examples with an absolute checkout path. | Ready to reuse as a formatter. Adapt paths and quoting for installed clients. |
| `doctor` | `scripts/doctor.mjs` uses Vite `runnerImport` and `loadEnv` from cwd, `src/lib/serverCheck.ts`, schema constant and English diagnostics. Checks public key, version and anonymous access. | Small adaptation. Compile the checker and selected messages. Distinguish offline diagnostics from a sign-in probe. |
| `setup:server` | `scripts/setup-server.mjs` prompts. `setupServer.mjs` uses Node crypto/fs, Supabase JS and Management API, reads module-relative SQL and `.env.example`, may create a billable project, change auth and write cwd `.env`. | Security review. Keep privileged setup in the checkout through MVP. |
| `player`, `ai`, stdio | Loader starts Vite middleware in each process, resolves `@/` and source paths via SSR, loads English via dynamic locale imports. A global storage shim, browser seat selector, client map and console redirection live for the process. | Extraction required. Plain Node import of `scripts/player/play.ts` failed with `ERR_MODULE_NOT_FOUND` at the service alias even on Node 26. |
| View and moves | `scripts/player/describe.ts`, `moves.ts`, event text, role/deck helpers, error text and `src/services`. `src/lib/supabase.ts` mixes RPCs with browser URL/history, Vite env, storage and per-slot clients. The phone store imports a React hook. | Extract transport and storage seams. Keep presentation and role rules shared. Test parallel identities across rooms and servers. |
| MCP | Existing stdio entry needs the MCP server and Zod at runtime. The MCP client is a test dependency. The advertised server version is hardcoded. | Small protocol adaptation after extraction. Verify the installed executable and generate its version. |
| AI | Node fetch, AbortSignal, OpenAI-compatible endpoints for OpenAI, Gemini, Groq and local Ollama. No provider SDK needed. `--show` can expose private pages. | Reuse model adapter. Review credentials, output, privacy and budget controls first. |
| Local game | Vite plugin plus Node HTTP, crypto, streams, ws, PGlite WASM and data. Bootstrap imported from tests. SQL read relative to cwd. Existing production Vite build uses injected deployment values and PWA caching. | Architectural change. Extract bootstrap and inject schema, build a dedicated local client, harden listener and authentication. |
| Trials | `scripts/aiTrial.mjs` and `scripts/aiInjectionTrial.mjs` start local HTTP, import TS directly, use trial helpers and provider or Claude subprocesses, write under `ai-trial/`. | Defer distribution. Default trial choices can spend money and store transcripts. |
| Simulation | `scripts/botGames.mjs` uses Node loader hooks, workers, TS and the test database. `simulate-decks.mjs` and `simulate-roles.mjs` sample SQL bots. The latter writes role figures. | Reuse measurements privately. These scripts document Node 22.18+. Keep source generation out of installed play. |
| Other tooling | `build-site.mjs` uses Vite and React SSR. `checkLive.mjs` uses Playwright. Latency measurement needs configured Supabase. Media, screenshots and site builds have their own assets. | Keep in the private project. |

A TypeScript transpilation and import walk followed runtime imports from the four player entry modules, resolving relative paths and `@/`, including dynamic locales. The play closure reached 31 files including React through the local store. Adding MCP, AI and trial reached 36 in total. No static cycle surfaced there. The walk omits loader-selected paths and does not prove the whole repository acyclic. The browser service barrel also re-exports administrative services. Keep these outside the public seat interface.

`vite`, `@electric-sql/pglite`, `ws`, `@modelcontextprotocol/server` and `zod` currently live under devDependencies. A production-only consumer needs the runtime subset for its entry point. Supabase JS already belongs to dependencies. Source combines ESM launchers and TypeScript with extensionless imports, aliases and `import.meta.env`. Native TS support varies across the root engine range. No app CommonJS entry is required. Check package export maps, platform binaries used by build tools, WASM/data file resolution, URLs with spaces, Windows shims, signal handling and process spawning on installed artifacts.

### Installation probes

The smallest standalone candidate is the configuration printer. In a scratch directory I copied only `scripts/mcpConfig.mjs` and LICENSE into a private ESM package and ran `npm pack --json --offline --ignore-scripts`. I installed the tarball with scripts disabled into a separate empty path containing spaces. With an empty child environment, the formatter accepted a spaced name and produced client examples. The generated path pointed to a missing sibling `mcp.mjs`. Add a test that executes the generated command through initialization and tool discovery. A JSON snapshot alone would miss this failure.

The checkout currently defaults to the local server. `--live` loads the repository .env only when both endpoint options match their defaults. Process variables override file values. Explicit target overrides work today, but a partial override can combine a custom URL with the default key. Generated examples inherit this behavior. Legacy entry points need compatibility tests before changing precedence.

### Existing test boundaries

- [Player tests](../../tests/player) cover move formatting, heartbeat and seat ownership, a subprocess client from a different directory, cancellation, role disclosure formatting, invalid moves, delayed providers, model limits and multiple seats. They load the checkout and share its development dependencies.
- [SQL tests](../../tests/supabase) use the canonical schema, including migrations, randomized games, player views, bot behavior, AI seat handling and local HTTP. [Stack tests](../../tests/stack) exercise Supabase access and concurrent requests. [Browser tests](../../tests/e2e) exercise full games, phone layouts and interruptions.
- Installed entry points, emitted declarations, missing assets, per-instance transports against two endpoints, original checkout removal, clean npm clients and the OS matrix need dedicated coverage. No package smoke job exists today.

## Baseline measurements

Darwin arm64, Node 26.15.1, npm 11.21.3, existing lockfile installation. Wall times are individual observations with some jobs concurrent. No cold-install estimate follows from these runs.

| Check | Wall time | Observed result |
| --- | ---: | --- |
| `npm run lint` | 12.63 s | Passed |
| `npm run typecheck:tests` | 8.74 s | Passed. The test config includes tests, site and local Vite configuration. Standalone entry coverage depends on imports. |
| `npm test` in restricted environment | 14.68 s | Socket bind EPERM, five suites failed setup, 118 files passed. |
| `npm run test:coverage` with sockets | 51.86 s | 1,086 tests in 123 files passed, including SQL rules, migration parity, masked views, local adapter, player, fake AI, trial, setup mocks and MCP. Statements 94.64%, branches 90.01%, functions 92.10%, lines 96.17%. Threshold 85% on src only. |
| `npm run build` | 6.05 s | Passed TypeScript and Vite. dist 1.8 MiB on disk, 104 precache entries totaling 1,413.88 KiB. |
| `npm run build:site` | 2.48 s | Passed, dist-site 3.1 MiB on disk. |
| `npm run test:stack` and `npm run test:e2e` | 1.98 s and 1.83 s | Both stopped at Supabase status before tests. Docker socket missing even outside sandbox. |
| Isolated Playwright Chromium, `tests/e2e/twoPhones.spec.ts` | 14.31 s | Two tests passed. The first exercised deck changes, the second played a complete game with live updates. Temporary config used Vite local, one worker and loopback. |

The full suite emitted jsdom navigation messages. Chromium logged a room refresh error during removal. Neither failed those checks. The separate [main CI run](https://github.com/AtaCanYmc/pocket-werewolf/actions/runs/52274105425) recorded successful Build & Verify and Test on Supabase jobs at this SHA. The latter runs the stack and browser suites. Local Docker parity remains unverified.

### Workflow probes

- Started the local Vite config on loopback with a strict port. HTML contained the local endpoint. Created a transient host using anonymous auth and the room RPC with AI enabled. Piped `ready`, `look` and `leave` through the player entry. Ready succeeded, process exited 0. Doctor on that explicit endpoint exited 0 and reported 8 ms. Startup to Vite URL took 805 ms and the sequence took 1.44 s. Measure database readiness separately in DX-04.
- Generated MCP config with a spaced name. The installed SDK client launched the source stdio entry from `/`, initialized in 224 ms, listed five tools and one prompt, and closed at 232 ms. The suite separately exercised joins, shutdown, cancellation, chat quotas, injection formatting and protocol-only output on connection failure.
- `npm pack --dry-run --offline --ignore-scripts --json` with a writable scratch cache selected 1,171 files, 8,458,908 bytes compressed and 13,829,339 unpacked. npm warned of .gitignore fallback. Selection included the test bootstrap, source loader, .env.example and SQL, excluded dist/index.html. Local dependency directories measured about 27 MiB for PGlite, 9 MiB for the Supabase family, 8.5 MiB for MCP server, 8.1 MiB for Zod and 200 KiB for ws. These are disk observations. Future package transfer sizes remain unknown.
- No distributable exists for a clean install test. Hosted provisioning, paid calls, third-party desktop clients, Windows, WebKit locally, offline installs, secure network hosting and persistent upgrades remain unverified. No provider spend, publication or deployment occurred.
