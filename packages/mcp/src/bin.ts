import { parseArgs } from 'node:util';
import { serveStdio } from '@modelcontextprotocol/server/stdio';
import { createMcpTable } from './server.js';

const DEFAULT_SERVER = 'http://localhost:5174/local-supabase';
const DEFAULT_KEY = 'local';

function resolveEndpoint(values: { server?: string; key?: string; live: boolean }) {
  const flagServer = values.server?.trim();
  const flagKey = values.key?.trim();
  if (Boolean(flagServer) !== Boolean(flagKey)) {
    throw new Error('Pass --server and --key together.');
  }
  if (values.live && flagServer) {
    throw new Error('Do not combine --live with --server/--key.');
  }
  if (flagServer && flagKey) return { server: flagServer, publicKey: flagKey };
  if (values.live) {
    const server = process.env.VITE_SUPABASE_URL?.trim();
    const publicKey = process.env.VITE_SUPABASE_ANON_KEY?.trim();
    if (!server || !publicKey) throw new Error('Set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY for --live.');
    return { server, publicKey };
  }
  const envServer = process.env.PW_SERVER?.trim();
  const envKey = process.env.PW_PUBLIC_KEY?.trim();
  if (Boolean(envServer) !== Boolean(envKey)) throw new Error('Set PW_SERVER and PW_PUBLIC_KEY together.');
  if (envServer && envKey) return { server: envServer, publicKey: envKey };
  return { server: DEFAULT_SERVER, publicKey: DEFAULT_KEY };
}

try {
  const { values } = parseArgs({
    strict: true,
    options: {
      name: { type: 'string', default: 'Claude' },
      server: { type: 'string' },
      key: { type: 'string' },
      live: { type: 'boolean', default: false }
    }
  });
  const { server, publicKey } = resolveEndpoint(values);
  const table = createMcpTable({ server, publicKey, name: values.name });

  let stopping = false;
  const stop = async () => {
    if (stopping) return;
    stopping = true;
    await table.leave().catch(err => console.error(err instanceof Error ? err.message : String(err)));
    process.exit(0);
  };
  process.stdin.once('end', () => { void stop(); });
  process.stdin.once('close', () => { void stop(); });
  process.once('SIGINT', () => { void stop(); });
  process.once('SIGTERM', () => { void stop(); });

  serveStdio(table.createServer, {
    onerror: err => console.error(err instanceof Error ? err.message : String(err))
  });
} catch (err) {
  console.error(err instanceof Error ? err.message : String(err));
  process.exit(2);
}
