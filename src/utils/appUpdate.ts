import { RoomStatus } from '@/types/game';

/**
 * Installing a new version reloads the page. In the middle of a game that would
 * throw away a half-written message and silence the narrator, which needs a tap to
 * speak again. So the new version waits until no game is running.
 */
let install: (() => void) | null = null;
let gameIsRunning = false;

function installIfIdle() {
  if (gameIsRunning || !install) return;
  const run = install;
  install = null;
  run();
}

/** Call when a new version is downloaded; runs `installUpdate` now or after the game. */
export function updateIsReady(installUpdate: () => void): void {
  install = installUpdate;
  installIfIdle();
}

/** Call with the status of the room on screen, or undefined outside a room. */
export function followGame(status: RoomStatus | undefined): void {
  gameIsRunning = status !== undefined && status !== 'lobby' && status !== 'ended';
  installIfIdle();
}
