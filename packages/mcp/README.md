# Pocket Werewolf MCP Server

Local stdio [Model Context Protocol (MCP)](https://modelcontextprotocol.io) server for [Pocket Werewolf](https://pocketwerewolf.com.tr/) AI players, built directly on `@pocket-werewolf/sdk`.

## Quick start

```bash
# Claude Code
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
