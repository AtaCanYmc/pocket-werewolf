# Developer Ecosystem · Decision log

The owner approved the [DX-00](DX_AUDIT.md) architecture for the private [DX-01 pilot](../../packages/sdk/README.md). The [contracts](CONTRACTS.md) and [roadmap](DX_ROADMAP.md) describe later stages. This page records the decisions as they were made. The packages have since been [published](DX_ROADMAP.md).

## ADR 1 · Distribution unit

One shared seat must support an installed integration without carrying the entire village. Today the private root loads the app source at runtime. The estimates below concern relative costs. Only the [checkout baseline](DX_AUDIT.md#baseline-measurements) has been measured.

| Criterion | A. One bin and library | B. SDK, MCP, CLI | C. Eight packages including protocol, AI, Arena, tests and server |
| --- | --- | --- | --- |
| Installation | One command for every case | One per use, SDK installed transitively | More combinations to explain |
| Runtime dependencies | All users get database and tool dependencies | MCP needs only SDK, protocol server and validation | Smallest individual subsets if deduped |
| Archive size | Client assets included for everyone | Client assets only with CLI | Can isolate server bytes even for CLI help |
| Startup | Lazy imports help CPU, every install downloads everything | Lazy CLI, direct stdio, no compiler at runtime | More package resolution, still needs measurement |
| API stability | Programmatic and command releases coupled | One typed player API, two adapters | Extra protocol and testing APIs become commitments |
| Isolation | Setup and model libraries reachable in every install | No setup credentials in seat or MCP, same process trust within each binary | Finer dependency selection, separate packages alone cannot isolate identities |
| Releases | One tag and rollback | Three artifacts in dependency order | More partial failure cases and peer ranges |
| Platforms | Every user inherits WASM and asset issues | Server platform tests isolated from stdio | More binaries and platform permutations |
| Tests | One tarball, weak evidence of import separation | Three tarballs plus SDK compatibility | Many cross-version combinations |
| Contributors | Fewest manifests, easy to import browser state | npm workspaces, one lockfile, explicit seams | Package navigation for small edits |
| Maintenance | Cheap initially, costly to split after adoption | Two dependency edges to police | Many changes require coordinated releases |
| Migration | Fast wrapper, expensive downstream cleanup | Incremental replacement under existing scripts | Largest simultaneous source and CI changes |

**Select B in stages.** MCP and custom players justify small independent installs. Bundle the local game with the CLI for the first server release. If measured install overhead makes CLI-only use impractical, revisit a server package. Keep Arena and AI implementation private until users need an independent API.

### Candidate dependency graph

| Workspace | Published interface | Direct runtime edges |
| --- | --- | --- |
| Root, private | Existing app, site and npm scripts | Browser adapters, shared service source, existing Vite pipeline |
| `packages/sdk`, `@pocket-werewolf/sdk` | Node ESM named exports for one seat, typed actions, events and errors | Supabase JS, projected shared services, move and view helpers |
| `packages/mcp`, `@pocket-werewolf/mcp` | `pocket-werewolf-mcp` executable, stdio only | SDK, MCP server, Zod |
| `packages/cli`, `pocket-werewolf` | `pocket-werewolf` executable, config generator, doctor, terminal, AI and eventually serve | SDK, Node built-ins. Add PGlite and ws only with serve. |
| Private source | SQL bootstrap, trial analysis, fake adapters, renderer, build scripts | Imported by owning builds. No consumer depends on a private workspace. |

The CLI prints a pinned MCP command. An optional `mcp serve` alias can delegate to an explicitly installed compatible binary using an argument array. Start with direct MCP execution to avoid fetching code inside a tool call. The SDK excludes MCP, model providers, React, Vite, PGlite, ws server, SQL, UI and filesystem credentials. Each adapter depends inward. Preserve `src/lib/supabase.ts` as browser entry, lint its imports and any extracted shared transport. No package imports the root application at runtime.

Keep npm and its lock. Use workspaces for builds and links, then test actual SemVer dependencies outside the workspace. No apps/web move or task orchestrator. Confirm scope, owners, competing binaries and registry identity before assigning public coordinates. Use a scoped CLI fallback if the unscoped name is unavailable. Reconcile the existing private root name before creating that workspace, using a distinct private build name or staged manifest while preserving release-please identity and npm scripts. Never flip root privacy to distribute tools.

## ADR 2 · Build without a source loader

The current loader resolves aliases, runtime translations and storage before loading TS. Native ESM is the output format. Native type stripping alone fails the import probe and imposes stronger Node requirements on research scripts. Plain tsc preserves aliases and extensionless paths unless the source is normalized. A single bundle obscures worker and SQL paths and makes WASM and SDK duplication harder to inspect.

1. Keep .mjs launchers with Node shebangs. Typecheck the complete published graph in a dedicated project. Emit ESM chunks with an explicit build-time alias resolver using the existing Vite toolchain in library mode. Bundle only owned code needed from the root. Leave dependencies external. Use TypeScript declaration emit and a consumer compile to catch leaked aliases or internal types. Treat English messages as a static entry. Leave the browser's lazy locale loading intact.
2. Use `exports` with types and import for the SDK. Ship `.d.ts`, explicit .js references and relative source maps after path and content review. Start with ESM only. Test downstream TS NodeNext and native import. Add CommonJS or browser conditions only with an integration and CI evidence. Browser hooks can keep their existing source API.
3. Resolve SQL, template, assets and worker locations relative to `import.meta.url`. Load installed WASM and data through the PGlite package. Preserve dynamic command loading so help does no I/O beyond reading code. Set executable modes and test npm shims. Use file URLs and path utilities, shell-free spawn and portable temporary directories. Require no install hooks.
4. Use `files` allowlists for compiled output, runtime assets, README, license and notices. Inspect every archive entry, source map and built HTML for credentials, home paths and hosted values. Reject repository tests, fixtures, private .env files, ai-trial, unrelated locales, site/media and dev tools. The playable web assets belong only to serve. Confirm install from a read-only cwd outside the repository.

Migration cost lies in isolating dependencies and verifying artifacts. Preserve the current source loader until all clients use compiled entry points, then replace script bodies with thin wrappers. Revert one wrapper at a time against the characterization tests. Keep one implementation throughout.

## ADR 3 · Database authority and local hosting

Use managed or self-hosted Supabase for shared deployments. Keep the existing local PGlite adapter for practice. There is no new rules server. The alternative of shipping Vite with a checkout exposes development behavior and couples runtime to source paths. A second in-memory game simulator would diverge from RLS, phase deadlines and role changes.

Extract only the empty-project initialization into a shared private module. Keep test-only caller switching and privileged assertions in tests. Feed both runtimes the canonical schema. Test a browser plus two independent seats against both adapters, including membership changes and forbidden views. Preserve the dev plugin and hot schema reapplication in development. Roll back by restoring its original factory. The packaged server needs a separate trust review and a build with isolated local defaults. See [server contract](CONTRACTS.md#local-game).

## ADR 4 · Versions and distribution

Keep the game on its current Release Please stream. Fully independent package releases would require a matrix before several consumers exist. Start the three tools in one independent DevKit stream at `0.1.0-next.0`, with coordinated versions and exact SDK dependencies. Build only the SDK and MCP until CLI is ready. Add the CLI at the current DevKit version. This may republish an unchanged SDK. Reconsider after the first stable clients diverge.

Public contracts include exported types, commands, error codes, machine formats, MCP tools and artifact readers. During 0.x put breaking changes in minor releases with migration examples. At 1.x use major releases for breaks, minor for compatible features and patch for compatible fixes. Warn on stderr and in docs for at least one minor before removing a legacy option in a major. Keep old command wrappers until migration evidence and separate approval. Track schemas, protocol negotiation and result formats independently. The initial compatibility matrix pairs each tool with its exact SDK and tested SQL snapshot. A game release number alone cannot select a backend.

### Distribution gates

1. Keep game deployment, schema checks and Release Please intact. Add read-only package checks on relevant PRs. Test npm ci, lint, script and declaration typechecks, coverage, production builds, database contracts, local Supabase and browser journeys. Test Node 22.18+, 24 and 26 on Linux, macOS and Windows before declaring support. Retain the root engine range for existing scripts. Choose the published minimum from dependency engine and platform results.
2. In CI run `npm pack --dry-run --json` and `npm pack` per candidate. Compare paths with an allowlist, verify permissions, source, license, SBOM, dependency tree, archive integrity, install size and vulnerability triage. Run from an isolated directory with no source mount, workspace links, ancestor node_modules, repo .env, global binaries or inherited keys. Install only tarballs and production dependencies with scripts disabled. Test an offline repeat from a warmed cache. Verify binaries, declarations, protocol, PGlite assets and cleanup. Use a disposable registry or independent staged installs to prove actual version resolution without symlinks.
3. Require reviewed names, namespace control, maintainers, protected environment, pinned build actions, reviewed lock changes and explicit publication approval. Prefer [npm trusted publishing](https://docs.npmjs.com/trusted-publishers/) with OIDC, short-lived job permissions and verified provenance. Use a distinct workflow and developer tags. Do not grant ordinary PRs publishing access. Rehearse in dry-run mode before any registry write.
4. On approval publish the tested SDK tarball first under `next`. Verify registry digest, provenance and clean install. Then publish dependent artifacts that passed against that exact SDK. Verify pinned npx help, installed join, stdio discovery, TypeScript sample and local game across supported runners. Record results and compatibility. Promote only after review. A failure freezes downstream steps. Keep the last good tag, request approval for tag changes or deprecation, publish a corrected patch through the same gates and retain the incident record.
5. Block on missing assets, hidden information leakage, authorization failures, credential leaks, corrupt stdio, unavailable dependencies, failed supported installs, gameplay or workflow regressions, or failing required checks. Treat remote registry listings, new organizations, public images and package publication as separate decisions.

[LICENSE](../../LICENSE), README and CONTRIBUTING specify GNU GPL version 3. The root lacks package license metadata. Keep the same licensing for extracted code. Confirm the exact SPDX grant before choosing an only or later suffix. Include notices and license text, publish matching source and build instructions for each distributed artifact, and check bundled assets and transitive licenses. Review downstream linking and redistribution expectations before advertising an embeddable SDK. Any relicensing needs rights review. See [GPLv3 sections 4–6](https://opensource.org/license/gpl-3-0).

### Performance checks

Repeat the [baseline](DX_AUDIT.md#baseline-measurements) on named runners with cold and warm caches. Record median and p95 over repeated starts, first help byte, initialized MCP handshake, first view, server HTTP and SQL readiness, time to first playable room, installed and downloaded bytes, idle RSS, growth per active room, provider calls per turn, games per hour and shutdown time. Compare 1, 2 and 4 seats, idle and active. Check handles and memory after repeated joins. First local game under a minute after installation is a goal. Set blocking budgets after the packed pilot. Fail any MCP install that pulls the playable client or the database.

## Existing workflows and migration tests

| Contract today | Preservation and check |
| --- | --- |
| Hosted link, PWA, guests, invitations, shared phones, spectators and bots | Keep the browser entry and deployment independent. Replay Chromium and WebKit with all roles, reconnect, storage and redaction. |
| `npm ci`, `npm run dev`, `npm run dev:local` and existing Make targets | Keep root paths, hot reload, default ports and local plugin. Exercise without credentials and with an explicit test target. |
| `npm run player -- ABCD` | Keep line input, names, passwords, look, ready, leave, EOF and signals. Record text against a fake table. |
| `npm run ai -- ABCD --model ollama/<model>` and `--new` | Retain repeated models, order, characters, language, bots, per-seat tokens and opt-in private display. Verify with injected model doubles. |
| `node scripts/mcp.mjs` and `npm run mcp:config` | Keep absolute script paths, --live, --server/--key, existing prompt, tool arguments and text. Snapshot config and drive a process from another cwd. |
| `npm run doctor` and `npm run setup:server` | Retain cwd env lookup for these scripts, public-key positional form, interactive setup and repair. Mock all management calls and file writes. |
| Hosted overrides and SQL Editor installs | Preserve browser confirmation, public key path, migration order and schema_version checks. Test a supported and an old snapshot. |
| Trials, simulations, Bruno, docs and media | Preserve arguments and historical result readers. Use offline fixture transcripts. Keep production examples and npm install instructions until installed equivalents ship. |
| CI, tags, changelog and deploy | Check root release diff, workflow triggers, lock reproducibility and both builds after each move. |

## Changes to the original proposal

- Reject a protocol package and a public engine package. The database already owns the rules and filtered view. A generated type can stay internal while only one SDK consumes it.
- Start with the SDK seam and stdio. Defer heavy server assets until the smallest installed path proves clean imports. Move tarball CI to the first workspace.
- Keep management writes outside the first binary. The existing wizard has a separate trust boundary and already works from source.
- Avoid changing the browser tree, adding build orchestration, implementing every command, or shipping separate provider SDKs. Current package scripts, fetch adapters and npm suffice.
- Defer persistent databases, LAN, Docker images, remote transport, alternate languages and visual analytics. Each adds operating or privacy obligations without evidence from the local pilot.
- Replace seeded-game promises with recorded configurations, actual assignments and uncertainty. Keep the existing human playtest gate before making product claims.
