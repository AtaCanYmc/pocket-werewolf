// A server of one's own for the game, on Supabase: npm run setup:server
import { createInterface } from 'node:readline/promises';
import { Writable } from 'node:stream';
import { SetupError, setUpServer } from './setupServer.mjs';

let isSecret = false;
const output = new Writable({
  write(chunk, _encoding, done) {
    if (!isSecret) process.stdout.write(chunk);
    done();
  }
});
const terminal = createInterface({ input: process.stdin, output, terminal: process.stdin.isTTY });
// Ctrl+C or Ctrl+D while a question is open. Its promise would never settle.
let isAsking = false;
terminal.on('close', () => {
  if (!isAsking) return;
  console.error('\nStopped.');
  process.exit(1);
});

async function ask(question) {
  isAsking = true;
  const answer = await terminal.question(question);
  isAsking = false;
  return answer;
}

async function askSecret(question) {
  process.stdout.write(question);
  isSecret = true;
  try {
    return (await ask('')).trim();
  } finally {
    isSecret = false;
    process.stdout.write('\n');
  }
}

console.log(`A server of your own for Pocket Werewolf

You only need this if you want your own database. To play, just open the game:
https://pocketwerewolf.atacanymc.com.tr
`);

try {
  let token = process.env.SUPABASE_ACCESS_TOKEN;
  if (!token) {
    console.log(`1. Sign in to Supabase, or create a free account.
2. Create an access token here: https://supabase.com/dashboard/account/tokens
   Choose "Generate new token", then "Create legacy token", because a token with limited
   access cannot create a project. Let it expire in 1 hour. This command does not store it.
`);
    token = await askSecret('3. Paste the token. It stays invisible: ');
  }
  if (!token) throw new SetupError('No token was entered.');
  await setUpServer({ token, ask, say: console.log });
} catch (err) {
  console.error(`\nStopped: ${err instanceof SetupError ? err.message : err.stack}`);
  process.exitCode = 1;
}
terminal.close();
