// An MCP server with which an AI takes a seat in the game, started by an MCP client:
// claude mcp add pocket-werewolf -- node <this folder>/mcp.mjs
// Standard output belongs to the protocol, so nothing here may print to it.
import { parseArgs } from 'node:util';
import { serveStdio } from '@modelcontextprotocol/server/stdio';
import { loadPlayer, SERVER_OPTIONS } from './player/load.mjs';

const { values } = parseArgs({ options: { name: { type: 'string', default: 'Claude' }, ...SERVER_OPTIONS } });
const { modules: [{ createTable }], close } = await loadPlayer(values, '/scripts/player/mcp.ts');
const table = createTable({ name: values.name });

let isStopping = false;
async function stop() {
  if (isStopping) return;
  isStopping = true;
  // Without a word to the others, they would wait for this player
  await table.leave().catch(err => console.error(err.message));
  await close();
  process.exit();
}
process.stdin.once('end', stop);
process.stdin.once('close', stop);
process.once('SIGINT', stop);
process.once('SIGTERM', stop);
serveStdio(table.createServer, { onerror: err => console.error(err.message) });
