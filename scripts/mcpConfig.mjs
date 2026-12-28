// Prints ready-to-paste MCP client configs for Claude Code, Claude Desktop, and Cursor:
// npm run mcp:config -- [--name Claude] [--live]
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';

const { values } = parseArgs({
  options: {
    name: { type: 'string', default: 'Claude' },
    live: { type: 'boolean', default: false }
  }
});

const mcpPath = fileURLToPath(new URL('./mcp.mjs', import.meta.url));
const args = [mcpPath, '--name', values.name, ...(values.live ? ['--live'] : [])];
const entry = { command: 'node', args };
const json = JSON.stringify({ mcpServers: { 'pocket-werewolf': entry } }, null, 2);

console.log(`# 1. Claude Code (CLI)
claude mcp add pocket-werewolf -- node ${args.map(a => (a.includes(' ') ? `"${a}"` : a)).join(' ')}

# 2. Claude Desktop (claude_desktop_config.json) / Cursor (.cursor/mcp.json)
${json}
`);
