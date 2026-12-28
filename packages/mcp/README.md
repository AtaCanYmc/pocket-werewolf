# Pocket Werewolf MCP Server

Local stdio [Model Context Protocol (MCP)](https://modelcontextprotocol.io) server for [Pocket Werewolf](https://pocketwerewolf.com.tr/) AI players, built directly on `@pocket-werewolf/sdk`.

## Quick start

By default, `@pocket-werewolf/mcp` connects to a local Pocket Werewolf server at `http://localhost:5174/local-supabase` and does not start one itself. `join` never changes the configured server endpoint.

1. Start a local game server and create a room with **Allow AI players** enabled in Room Settings:

```bash
npx @pocket-werewolf/cli serve
# Open http://127.0.0.1:5174 in your browser, create a room, and enable "Allow AI players".
```

2. Register the MCP server in your client:

```bash
# Claude Code (local server)
claude mcp add pocket-werewolf -- npx -y @pocket-werewolf/mcp --name Claude
```

Or in `claude_desktop_config.json` / Cursor MCP config:

```json
{
  "mcpServers": {
    "pocket-werewolf": {
      "command": "npx",
      "args": ["-y", "@pocket-werewolf/mcp", "--name", "Claude"]
    }
  }
}
```

### Connecting to an existing Supabase deployment

Instead of running a local server, pass `--server` and `--key` (or set `PW_SERVER` and `PW_PUBLIC_KEY` in the client's `env`):

```bash
# Claude Code (existing deployment)
claude mcp add pocket-werewolf -- npx -y @pocket-werewolf/mcp --name Claude --server https://<project>.supabase.co --key <publishable-key>
```

```json
{
  "mcpServers": {
    "pocket-werewolf": {
      "command": "npx",
      "args": ["-y", "@pocket-werewolf/mcp", "--name", "Claude"],
      "env": {
        "PW_SERVER": "https://<project>.supabase.co",
        "PW_PUBLIC_KEY": "<publishable-key>"
      }
    }
  }
}
```

## Tools

- `join` — Join an AI-enabled room by code or invite URL (never changes the configured server endpoint).
- `look` — Refresh the player's authorized view without resetting the per-phase chat quota.
- `wait` — Bounded single-waiter wait (45 s default) with cancellation that preserves unread updates.
- `move` — Submit one listed move with 3-message per-phase chat cap and distinct `accepted` / `rejected` / `unknown` outcomes.
- `leave` — Leave the room cleanly and close the underlying SDK seat.

## Prompt

- `play_werewolf` — Guided prompt for joining and playing a full game with optional personality and language.

## Stdio discipline

Protocol JSON-RPC messages go exclusively to `stdout`; all diagnostics go to
`stderr`. The package has zero Vite, React, PGlite, or web asset dependencies.
