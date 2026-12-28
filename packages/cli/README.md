# Pocket Werewolf CLI

Command-line toolkit for [Pocket Werewolf](https://pocketwerewolf.com.tr/) built on `@pocket-werewolf/sdk`.

## Quick start

```bash
npx @pocket-werewolf/cli serve
npx @pocket-werewolf/cli doctor            # in a second terminal
npx @pocket-werewolf/cli mcp config --client cursor
```

## Commands

- `pocket-werewolf --help` / `--version` — Offline usage and version info.
- `pocket-werewolf serve [--host 127.0.0.1] [--port 5174] [--json]` — Starts an ephemeral loopback-only local game server backed by in-process PGlite and the packaged web client (rooms are discarded on shutdown; LAN binding is blocked).
- `pocket-werewolf doctor [--server <url> --key <key> | --live] [--json]` — Checks server reachability, public key, schema version and anonymous sign-in status without writing or signing in.
- `pocket-werewolf play <CODE> [--name <name>] [--password <pass>] [--json]` — Joins an AI-enabled room from the terminal and reads one command per line.
- `pocket-werewolf ai join <CODE> --model <provider/model> [--max-tokens 50000] [--max-requests 100] [--json]` — Seats an AI player with budget controls and simple-move fallback.
- `pocket-werewolf ai new --model <provider/model> [--bots 3] [--json]` — Creates a room with an AI host and bots.
- `pocket-werewolf ai arena --config <manifest.json> [--dry-run] [--resume] [--allow-paid] [--output <dir>] [--json]` — Runs multi-game AI benchmarks against ephemeral PGlite servers with deterministic seat rotation, versioned JSON/JSONL/CSV artifacts, torn-line quarantine, and resume support (paid models require `--allow-paid`).
- `pocket-werewolf mcp config [--client <claude-code|claude-desktop|cursor|windsurf|all>] [--json]` — Prints pinned MCP client configuration without modifying local files.

## Configuration precedence

1. Explicit `--server` and `--key` flags (must be passed together).
2. `PW_SERVER` and `PW_PUBLIC_KEY` environment variables (must be set together).
3. `--live` flag using the environment variables `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`. It does not read a `.env` file, and stops if one of them is missing.
4. Loopback default (`http://localhost:5174/local-supabase`, key `local`).

## Verification

From the repository root run `npm run typecheck:packages && npm run test:packages`
to build, pack and verify `@pocket-werewolf/sdk`, `@pocket-werewolf/mcp`, and
`@pocket-werewolf/cli` in an isolated temporary directory outside the checkout.
