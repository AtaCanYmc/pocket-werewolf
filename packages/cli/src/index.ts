export { cliVersion, runCli, type CliIo } from './commands.js';
export { startLocalServer, type LocalServerHandle, type LocalServerOptions } from './server.js';
export {
  CHARACTERS,
  ModelLimitError,
  ModelSetupError,
  connectModel,
  readMoves,
  runAiSeat,
  type AiAnswer,
  type AiMessage,
  type AiRunResult,
  type AiSeatOptions,
  type AskModel
} from './ai.js';
export {
  buildSchedule,
  runArena,
  validateArenaManifest,
  type ArenaGameRecord,
  type ArenaLimits,
  type ArenaManifest,
  type ArenaSummary,
  type RunArenaOptions
} from './arena.js';
export {
  CliError,
  DEFAULT_LOCAL_KEY,
  DEFAULT_LOCAL_SERVER,
  EXIT_CODES,
  redactSecrets,
  resolveTarget,
  sanitizeTerminal,
  type ExitCode,
  type TargetConfig
} from './config.js';
