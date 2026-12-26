import { claimHost, expirePhase, getPlayerView, joinRoom, leaveRoom, sendHeartbeat } from '@/services/gameEngine';
import type { PlayerView } from '@/types/game';
import { formatErrorMessage, isNotInRoom } from '@/utils/errors';
import { isNextHost } from '@/utils/nextHost';
import { describe, describeEntry, secondsLeft } from './describe';
import { makeMove, movesOf } from './moves';

const REFRESH_MS = 3000;
const HEARTBEAT_MS = 10_000;
/** The phones of people end a phase first, as in PhaseTimer.tsx */
const BACKUP_SECONDS = 2;
/** A host whose phone was only locked for a moment keeps the role, as in useRealtimeRoom.ts */
const CLAIM_MS = 12_000;
const AVATAR = '🔮';

interface Seat {
  code: string;
  name: string;
  password?: string;
  /** Receives what the player should read: everything when the phase changes, and what is new in between */
  tell: (text: string) => void;
}

/**
 * Takes a seat in a room and keeps it, as a phone does. The returned `finished` resolves when
 * the player is no longer in the room.
 */
export async function sitDown({ code, name, password, tell }: Seat) {
  // Everyone at the table has to know. The database has no mark for it yet.
  const { room: { id }, player } = await joinRoom(code, `${name.trim().slice(0, 15)} (AI)`, AVATAR, password);
  if (!player) {
    await leaveRoom(id);
    throw new Error('This game has already started. Join when the room is back in the lobby.');
  }

  let view: PlayerView;
  let readAt = 0;
  let told = { phase: '', logs: new Set<string>() };
  let isOver = false;
  let isLeaving = false;
  let hostGoneSince: number | null = null;
  let problem = '';
  let finish = () => {};
  const finished = new Promise<void>(resolve => { finish = resolve; });
  const meIn = (from: PlayerView) => from.players.find(p => p.id === player.id)!;
  const look = () => describe(view, meIn(view), secondsLeft(view, readAt));

  const stop = () => {
    isOver = true;
    clearInterval(refreshing);
    clearInterval(beating);
    finish();
  };

  async function read() {
    const next = await getPlayerView(id);
    if (isOver) return;
    view = next;
    readAt = Date.now();
    const { room, logs } = view;
    const { court, condemned, runoff, speakers } = room.settings;
    const phase = JSON.stringify([room.status, room.round, court, condemned, runoff, speakers?.[0] === player!.id, room.settings.pendingHunter?.hunterId, view.pack_target_id, meIn(view).is_host, movesOf(view, meIn(view)).some(m => m.name === 'next')]);
    if (phase !== told.phase) tell(look());
    else {
      const news = logs.filter(log => !told.logs.has(log.id)).map(describeEntry);
      if (news.length > 0) tell(news.join('\n'));
    }
    told = { phase, logs: new Set(logs.map(log => log.id)) };
  }

  // One after the other, so that an older answer never replaces a newer one
  let lastRead: Promise<unknown> = Promise.resolve();
  function refresh(): Promise<void> {
    const result = lastRead.then(read);
    lastRead = result.catch(() => {});
    return result;
  }

  /** Runs in the background, so a weak connection is told once and tried again. */
  async function keepUp(work: () => Promise<unknown>) {
    try {
      await work();
      problem = '';
    } catch (err) {
      if (isOver || isLeaving) return;
      if (isNotInRoom(err)) {
        tell('You are no longer in this room.');
        return stop();
      }
      const message = formatErrorMessage(err);
      if (message !== problem) tell(`Problem: ${message} Trying again.`);
      problem = message;
    }
  }

  let isRefreshing = false;
  const refreshing = setInterval(async () => {
    if (isRefreshing) return;
    isRefreshing = true;
    await keepUp(async () => {
      const seconds = secondsLeft(view, readAt);
      if (seconds !== null && seconds <= -BACKUP_SECONDS) await expirePhase(id);
      await refresh();
      // Nobody else is here to play with, and an AI does not keep a room open
      if (view.players.every(p => p.id === player.id || p.is_bot) && meIn(view).is_host) return leave('Everyone else has left.');

      if (!isNextHost(view.players, player.session_id)) hostGoneSince = null;
      else if (Date.now() - (hostGoneSince ??= Date.now()) >= CLAIM_MS) await claimHost(id);
    });
    isRefreshing = false;
  }, REFRESH_MS);
  const beating = setInterval(() => keepUp(() => sendHeartbeat(id)), HEARTBEAT_MS);

  /** Keeps the seat if the server does not answer, so that leaving can be tried again. */
  async function leave(reason?: string) {
    if (isOver || isLeaving) return;
    isLeaving = true;
    try {
      await leaveRoom(id).catch(err => { if (!isNotInRoom(err)) throw err; });
      if (reason) tell(reason);
      stop();
    } finally {
      isLeaving = false;
    }
  }

  /** Carries out what the player typed, and tells them how it went. Returns what was wrong, if anything. */
  async function type(line: string): Promise<string | void> {
    const word = line.trim().toLowerCase();
    if (!word || isOver) return;
    try {
      if (word === 'leave') return await leave();
      if (word === 'look') {
        await refresh();
        return tell(look());
      }
      await makeMove(line, view, meIn(view));
      tell(`Done: ${line.trim()}`);
      await refresh();
      // What a Seer or a Sorceress learned is part of the whole page
      if (word.startsWith('inspect')) tell(look());
    } catch (err) {
      // A server that is down may answer without a word
      const message = formatErrorMessage(err) || 'The server did not answer.';
      tell(`Not done: ${message}`);
      return message;
    }
  }

  try {
    await sendHeartbeat(id);
    await refresh();
  } catch (err) {
    await leave().catch(stop);
    throw err;
  }
  /** What the player knows right now, also as the text they would read. */
  const state = () => ({ view, me: meIn(view), page: look(), seconds: secondsLeft(view, readAt) });
  return { type, leave, finished, state };
}
