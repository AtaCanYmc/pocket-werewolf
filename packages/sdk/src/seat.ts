import { PlayerError } from './errors';
import { errorTexts } from '@/i18n/errorTexts';
import type { PlayerActions } from '@/services/playerActions';
import { PACES } from '@/config/pace';
import type { PlayerView } from '@/types/game';
import { tableDeck } from '@/utils/deckBalance';
import { formatErrorMessage, isNotInRoom } from '@/utils/errors';
import { isNextHost } from '@/utils/nextHost';
import { describe, describeEntry, secondsLeft } from './describe';
import { playerMoves } from './moves';

const REFRESH_MS = 3000;
const HEARTBEAT_MS = 10_000;
/** The phones of people end a phase first, as in PhaseTimer.tsx */
const BACKUP_SECONDS = 2;
/** A host whose phone was only locked for a moment keeps the role, as in useRealtimeRoom.ts */
const CLAIM_MS = 12_000;
const AVATAR = '🔮';
/** The database has this many names for bots, and adds fewer without a word if asked for more */
const MAX_BOTS = 15;

/** A new room for this many people, and bots */
export interface NewTable { people: number; bots: number }

export interface Seat {
  /** The room to join, or a table to open */
  code: string | NewTable;
  name: string;
  password?: string;
  /** Receives what the player should read: everything when the phase changes, and what is new in between */
  tell: (text: string) => void;
  /** Called only when the game actually moves to a new phase/round, never on manual look() */
  onPhase?: () => void;
  onRead?: () => void;
  onProblem?: () => void;
}

/**
 * Takes a seat in a room and keeps it, as a phone does. The returned `finished` resolves when
 * the player is no longer in the room.
 */
export async function openSeat({ code, name, password, tell, onPhase, onRead, onProblem }: Seat, actions: PlayerActions) {
  const { addBots, claimHost, createRoom, expirePhase, getPlayerView, joinRoom, leaveRoom, sendHeartbeat } = actions;
  const { movesOf, makeMove } = playerMoves(actions);
  const shownName = name.trim().slice(0, 20);
  const isNew = typeof code !== 'string';
  if (isNew && code.bots > MAX_BOTS) throw new Error(`A room has at most ${MAX_BOTS} bots.`);
  const membership = await (isNew
    // Everyone gets to talk before the first one dies
    ? createRoom(shownName, AVATAR, tableDeck(code.people + code.bots), { ...PACES.quick, calmFirstNight: true }, undefined, true)
    : joinRoom(code, shownName, AVATAR, password, false, undefined, true));
  if (!membership?.room?.id || typeof membership.room.code !== 'string' || !('player' in membership)) {
    throw new PlayerError('INVALID_VIEW', 'join', 'Invalid room membership.');
  }
  const { room: { id, code: roomCode } } = membership;
  if (!membership.player) {
    await leaveRoom(id);
    throw new Error('This game has already started. Join when the room is back in the lobby.');
  }
  const identity = membership.player;

  let view: PlayerView;
  let readAt = 0;
  let told = { phase: '', logs: new Set<string>() };
  let isOver = false;
  let isLeaving = false;
  let hostGoneSince: number | null = null;
  let problem = '';
  let finish = () => {};
  const finished = new Promise<void>(resolve => { finish = resolve; });
  const meIn = (from: PlayerView) => from.players.find(p => p.id === identity.id)!;
  const look = () => describe(view, meIn(view), secondsLeft(view, readAt), movesOf(view, meIn(view)));

  const timers: ReturnType<typeof setInterval>[] = [];
  const stop = () => {
    if (isOver) return;
    isOver = true;
    timers.forEach(timer => clearInterval(timer));
    finish();
  };

  async function read() {
    if (isOver) return;
    const next = await getPlayerView(id);
    if (isOver) return;
    if (!next?.room?.settings || next.room.id !== id || !Number.isSafeInteger(next.room.round) ||
        typeof next.room.status !== 'string' || !Array.isArray(next.players) || !Array.isArray(next.logs) ||
        !Array.isArray(next.votes) || !Array.isArray(next.night_actions) ||
        next.players.some(p => !p || typeof p.id !== 'string' || typeof p.name !== 'string' || typeof p.is_alive !== 'boolean') ||
        next.logs.some(log => !log || typeof log.id !== 'string') ||
        new Set(next.players.map(p => p.id)).size !== next.players.length) {
      throw new PlayerError('INVALID_VIEW', 'join', 'Invalid room membership.');
    }
    if (!next.players.some(p => p.id === identity.id)) throw new Error(errorTexts.notInRoom);
    view = next;
    readAt = Date.now();
    const { room, logs } = view;
    const { court, condemned, runoff, speakers } = room.settings;
    const phase = JSON.stringify([room.status, room.round, court, condemned, runoff, speakers?.[0] === identity.id, room.settings.pendingHunter?.hunterId, view.pack_target_id, meIn(view).is_host, movesOf(view, meIn(view)).some(m => m.name === 'next')]);
    if (phase !== told.phase) {
      onPhase?.();
      tell(look());
    } else {
      const news = logs.filter(log => !told.logs.has(log.id)).map(describeEntry);
      if (news.length > 0) tell(news.join('\n'));
    }
    told = { phase, logs: new Set(logs.map(log => log.id)) };
    onRead?.();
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
      onProblem?.();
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
  async function poll() {
    if (isOver || isLeaving || isRefreshing) return;
    isRefreshing = true;
    await keepUp(async () => {
      const seconds = secondsLeft(view, readAt);
      if (seconds !== null && seconds <= -BACKUP_SECONDS) await expirePhase(id);
      await refresh();
      if (isOver || isLeaving) return;
      // Nobody else is here to play with, and an AI does not keep a room open
      if (!isNew && view.players.every(p => p.id === identity.id || p.is_bot) && meIn(view).is_host) return leave('Everyone else has left.');

      if (!isNextHost(view.players, identity.session_id)) hostGoneSince = null;
      else if (Date.now() - (hostGoneSince ??= Date.now()) >= CLAIM_MS) await claimHost(id);
    });
    isRefreshing = false;
  }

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
      try {
        await refresh();
        // What a Seer or a Sorceress learned is part of the whole page
        if (word.startsWith('inspect')) tell(look());
      } catch {
        // The move succeeded; background polling will refresh the view
      }
    } catch (err) {
      // A server that is down may answer without a word
      const message = formatErrorMessage(err) || 'The server did not answer.';
      tell(`Not done: ${message}`);
      return message;
    }
  }

  try {
    await sendHeartbeat(id);
    if (isNew && code.bots > 0) await addBots(id, code.bots);
    await refresh();
  } catch (err) {
    await leave().catch(stop);
    throw err;
  }
  timers.push(setInterval(poll, REFRESH_MS));
  let sending = false;
  timers.push(setInterval(async () => {
    if (isOver || isLeaving || sending) return;
    sending = true;
    try {
      await keepUp(() => sendHeartbeat(id));
    } finally {
      sending = false;
    }
  }, HEARTBEAT_MS));

  /** What the player knows right now, also as the text they would read. */
  const state = () => ({ view, me: meIn(view), page: look(), seconds: secondsLeft(view, readAt) });
  return { type, leave, finished, state, code: roomCode, refresh, stop, moves: () => movesOf(view, meIn(view)) };
}
