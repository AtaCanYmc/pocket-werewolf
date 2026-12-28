import { EXIT_CODES, runCli } from './index.js';

const controller = new AbortController();
let signalExit: number | null = null;
const handleSignal = (code: number) => {
  if (signalExit !== null) process.exit(code);
  signalExit = code;
  controller.abort();
};

process.on('SIGINT', () => handleSignal(EXIT_CODES.SIGINT));
process.on('SIGTERM', () => handleSignal(EXIT_CODES.SIGTERM));

const code = await runCli(process.argv.slice(2), {
  stdout: process.stdout,
  stderr: process.stderr,
  stdin: process.stdin,
  env: process.env,
  signal: controller.signal
});

process.exit(signalExit ?? code);
