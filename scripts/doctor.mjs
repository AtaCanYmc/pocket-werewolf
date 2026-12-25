// Says what is wrong with a server of one's own: npm run doctor [-- <address> <public key>]
import { resolve } from 'node:path';
import { loadEnv, runnerImport } from 'vite';

// The check and its texts are those of the app
const config = { configFile: false, logLevel: 'error', resolve: { alias: { '@': resolve('src') } } };
const load = async path => (await runnerImport(path, config)).module;
const [{ checkServer }, { default: texts }] = await Promise.all([load('./src/lib/serverCheck.ts'), load('./src/i18n/locales/en.ts')]);

const env = loadEnv('development', process.cwd());
const [address = env.VITE_SUPABASE_URL ?? '', key = env.VITE_SUPABASE_ANON_KEY ?? ''] = process.argv.slice(2);

if (!address) {
  console.log('No server is set up in .env. Create one with "npm run setup:server", or play without one with "npm run dev:local".');
  process.exitCode = 1;
} else {
  console.log(`Checking ${address}`);
  const { problem, latencyMs, fixUrl, detail } = await checkServer(address, key);
  if (!problem) {
    console.log(`The server works (${latencyMs} ms).`);
  } else {
    console.log(`\n${texts.serverProblems[problem]}${detail ? `\n${detail}` : ''}`);
    if (fixUrl) console.log(`Fix it here: ${fixUrl}`);
    if (['noDatabase', 'oldDatabase', 'signInsOff'].includes(problem)) {
      console.log('Or run "npm run setup:server" and choose this project. It repairs this for you.');
    }
    process.exitCode = 1;
  }
}
