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

const RELOADED_KEY = 'PW_RELOADED_AT';

/**
 * Call when a part of the app cannot be loaded. After a new version is deployed, the parts of the
 * old one are gone, and only a reload helps. It waits until the server answers, as a page that
 * loads again without a connection is lost, and happens once a minute at most.
 */
export async function reloadForMissingPart(): Promise<void> {
  try {
    if (Date.now() - Number(sessionStorage.getItem(RELOADED_KEY)) < 60_000) return;
  } catch {
    return;
  }
  const answer = await fetch(window.location.pathname, { cache: 'no-store' }).catch(() => null);
  if (!answer?.ok) return;
  try {
    sessionStorage.setItem(RELOADED_KEY, String(Date.now()));
  } catch {
    return;
  }
  window.location.reload();
}
