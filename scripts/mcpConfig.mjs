// Prints ready-to-paste setup commands for MCP clients (Claude Code, Claude Desktop, Cursor)
// and direct AI models (local Ollama + cloud OpenAI, Gemini, Groq):
// npm run mcp:config -- [--name Claude] [--code WOLF] [--language Turkish] [--live]
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';

const USAGE = `Usage: npm run mcp:config -- [options]

Options:
  --name <name>       Player name for examples (default: Claude)
  --code <ROOM>       Room code for examples (default: WOLF)
  --language <lang>   Chat language for examples (e.g. Turkish, English)
  --live              Target the live Supabase server in .env instead of dev:local
  --help              Show this help`;

const { values } = parseArgs({
  options: {
    name: { type: 'string', default: 'Claude' },
    code: { type: 'string', default: 'WOLF' },
    language: { type: 'string' },
    live: { type: 'boolean', default: false },
    help: { type: 'boolean', default: false }
  }
});

if (values.help) {
  console.log(USAGE);
  process.exit(0);
}

const quote = value => (/^[A-Za-z0-9_./:@=-]+$/.test(value) ? value : `'${value.replaceAll("'", "'\\''")}'`);
const mcpPath = fileURLToPath(new URL('./mcp.mjs', import.meta.url));
const mcpArgs = [mcpPath, '--name', values.name, ...(values.live ? ['--live'] : [])];
const mcpJson = JSON.stringify({ mcpServers: { 'pocket-werewolf': { command: 'node', args: mcpArgs } } }, null, 2);

const extraFlags = [
  values.language ? `--language ${quote(values.language)}` : '',
  values.live ? '--live' : ''
].filter(Boolean).join(' ');
const tail = extraFlags ? ` ${extraFlags}` : '';
const code = values.code.toUpperCase();
const name = quote(values.name);

console.log(`# 1. MCP — Claude Code (CLI)
claude mcp add pocket-werewolf -- node ${mcpArgs.map(quote).join(' ')}

# 2. MCP — Claude Desktop (claude_desktop_config.json) / Cursor (.cursor/mcp.json) / Windsurf
${mcpJson}

# 3. Local AI — Free & Private (Ollama, no API key needed)
# Recommended: fast non-thinking instruct models (e.g. qwen2.5:7b, llama3.2:8b) so turns stay well under 25s.
npm run ai -- ${code} --model ollama/qwen2.5:7b --name ${name}${tail}

# 4. Cloud / Paid AI Models (add keys to .env WITHOUT VITE_ prefix: OPENAI_API_KEY, GEMINI_API_KEY, GROQ_API_KEY)
npm run ai -- ${code} --model openai/gpt-4o-mini --name ${name}${tail}
npm run ai -- ${code} --model gemini/gemini-2.5-flash --name ${name}${tail}
npm run ai -- ${code} --model groq/openai/gpt-oss-120b --name ${name}${tail}

# 5. Multi-Model Table (up to 4 AI players per room, or --new to watch AIs + bots)
npm run ai -- ${code} --model ollama/qwen2.5:7b --model gemini/gemini-2.5-flash --character suspicious --character bold${tail}
npm run ai -- --new --model openai/gpt-4o-mini --model gemini/gemini-2.5-flash --bots 4${tail}

# Checklist
- Host must turn on "Allow AI players" in Room Settings before any AI joins.
- ${values.live ? 'Uses VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY from .env (or pass --server and --key).' : 'Start the local game first with "npm run dev:local" (or re-run with --live).'}
- Cloud models receive room names and chat messages; inform the table before playing.
`);
