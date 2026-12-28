import { chmodSync, copyFileSync } from 'node:fs';
import { rolldown } from 'rolldown';

const external = (id) =>
  id === '@pocket-werewolf/sdk' ||
  id.startsWith('@pocket-werewolf/sdk/') ||
  id === '@modelcontextprotocol/server' ||
  id.startsWith('@modelcontextprotocol/server/') ||
  id === 'zod' ||
  id.startsWith('node:');

const libBundle = await rolldown({ input: 'src/index.ts', platform: 'node', external });
try {
  await libBundle.write({ file: 'dist/index.js', format: 'esm', codeSplitting: false });
} finally {
  await libBundle.close();
}

const binBundle = await rolldown({ input: 'src/bin.ts', platform: 'node', external });
try {
  await binBundle.write({
    file: 'dist/bin.mjs',
    format: 'esm',
    codeSplitting: false,
    banner: '#!/usr/bin/env node'
  });
} finally {
  await binBundle.close();
}

chmodSync('dist/bin.mjs', 0o755);
for (const file of ['index.d.ts', 'server.d.ts', 'prompts.d.ts']) {
  copyFileSync('dist/types/packages/mcp/src/' + file, 'dist/' + file);
}
copyFileSync('../../LICENSE', 'dist/LICENSE');
