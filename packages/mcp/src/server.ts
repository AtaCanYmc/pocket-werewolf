import { McpServer } from '@modelcontextprotocol/server';
import {
  PlayerError,
  WerewolfClient,
  type Action,
  type MoveName,
  type PlayerOptions,
  type Snapshot
} from '@pocket-werewolf/sdk';
import * as z from 'zod';
import manifest from '../package.json' with { type: 'json' };
import { mcpInstructions, mcpPlayPrompt } from './prompts.js';

export const mcpVersion: string = manifest.version;

/** Some clients end a call after a minute */
const DEFAULT_WAIT_MS = 45_000;
const MESSAGES_PER_PHASE = 3;
const MAX_UNREAD = 32;
const SPOKEN = new Set(['say', 'pack', 'suspect', 'trust', 'ask', 'accuse', 'clear']);
const WRITE_MOVES = new Set(['say', 'pack', 'last']);
const NO_SEAT = 'You are not in a room. Join one first.';

export interface McpTableOptions {
  server: string;
  publicKey: string;
  name: string;
  waitMs?: number;
  timeoutMs?: number;
  createClient?: (options: PlayerOptions) => WerewolfClient;
}

/** Extracts a room code (and optional password) from either a bare code or a full invite URL. */
export function parseRoomInput(input: string): { code: string; password?: string } {
  const trimmed = input.trim();
  if (/^https?:\/\//i.test(trimmed)) {
    try {
      const url = new URL(trimmed);
      const code = (url.searchParams.get('code') ?? url.searchParams.get('join') ?? url.searchParams.get('room') ?? '').trim();
      const password = (url.searchParams.get('pw') ?? url.searchParams.get('password') ?? '').trim() || undefined;
      if (code) return { code, password };
    } catch {
      // Fall through to raw input
    }
  }
  return { code: trimmed };
}

function parseMoveLine(line: string, snapshot: Snapshot): { kind: 'leave' } | { kind: 'action'; action: Action; word: string } | { kind: 'error'; message: string } {
  const [, rawName, rest] = /^\s*(\S*)\s*([\s\S]*?)\s*$/.exec(line.trim())!;
  const word = rawName.toLowerCase();
  if (!word) return { kind: 'error', message: 'Provide one of the listed moves.' };
  if (word === 'leave') return { kind: 'leave' };

  const choice = snapshot.moves.find(m => m.name === word);
  if (!choice) {
    const allowed = snapshot.moves.map(m => m.name).join(', ') || 'only wait';
    return { kind: 'error', message: `You cannot do "${rawName}" now. You can: ${allowed}.` };
  }
  if (choice.needsText) {
    if (!rest) return { kind: 'error', message: `Write what you want to say after "${choice.name}".` };
    return { kind: 'action', word, action: { name: choice.name as 'say' | 'pack' | 'last', text: rest, revision: snapshot.revision } };
  }
  if (choice.count === 0) {
    return { kind: 'action', word, action: { name: choice.name as Exclude<MoveName, 'say' | 'pack' | 'last'>, revision: snapshot.revision } };
  }
  if (choice.canPass && rest.toLowerCase() === 'nobody') {
    return { kind: 'action', word, action: { name: choice.name as Exclude<MoveName, 'say' | 'pack' | 'last'>, targets: [], revision: snapshot.revision } };
  }

  const ids = rest.split(/[\s,]+/).filter(Boolean).map(token => {
    const idx = Number(token) - 1;
    const player = Number.isInteger(idx) ? snapshot.players[idx] : undefined;
    return player && choice.targets.includes(player.id) ? player.id : undefined;
  });
  if (ids.length !== choice.count || ids.includes(undefined) || new Set(ids).size < choice.count) {
    const numbers = choice.targets.map(id => snapshot.players.findIndex(p => p.id === id) + 1).filter(n => n > 0).join(', ');
    return { kind: 'error', message: `"${choice.name}" needs ${choice.count === 2 ? 'two different numbers' : 'a number'} out of ${numbers}${choice.canPass ? ', or "nobody"' : ''}.` };
  }
  if (WRITE_MOVES.has(choice.name)) {
    return { kind: 'error', message: `Write what you want to say after "${choice.name}".` };
  }
  return { kind: 'action', word, action: { name: choice.name as Exclude<MoveName, 'say' | 'pack' | 'last'>, targets: ids as string[], revision: snapshot.revision } };
}

function summarizeSnapshot(snapshot: Snapshot) {
  return {
    code: snapshot.code,
    revision: snapshot.revision,
    phase: snapshot.phase,
    round: snapshot.round,
    seconds: snapshot.seconds,
    alive: snapshot.me.alive,
    moves: snapshot.moves.map(m => m.name)
  };
}

/** One isolated seat backed by WerewolfClient, exposed as an MCP stdio server. */
export function createMcpTable({
  server: serverUrl,
  publicKey,
  name,
  waitMs = DEFAULT_WAIT_MS,
  timeoutMs = 10_000,
  createClient = opts => new WerewolfClient(opts)
}: McpTableOptions) {
  let client: WerewolfClient | null = null;
  let unsubscribe: (() => void) | null = null;
  let latest: Snapshot | null = null;
  let unread: Snapshot[] = [];
  let overflow = false;
  let spoken = { key: '', count: 0 };
  let activeWaiter: (() => void) | null = null;

  const wake = () => {
    const fn = activeWaiter;
    activeWaiter = null;
    fn?.();
  };

  const resetSeat = () => {
    unsubscribe?.();
    unsubscribe = null;
    client = null;
    latest = null;
    unread = [];
    overflow = false;
    spoken = { key: '', count: 0 };
    wake();
  };

  const ok = (text: string, data: Record<string, unknown> = {}) => ({
    content: [{ type: 'text' as const, text }],
    structuredContent: { schemaVersion: 1, ok: true, ...data }
  });

  const refuse = (code: string, text: string, extra: Record<string, unknown> = {}) => ({
    content: [{ type: 'text' as const, text }],
    structuredContent: { schemaVersion: 1, ok: false, error: { code, message: text }, ...extra },
    isError: true
  });

  // Serialize seat mutations so concurrent tool calls never race.
  let queue: Promise<unknown> = Promise.resolve();
  const inTurn = <T>(work: () => Promise<T>): Promise<T> => {
    const result = queue.then(work);
    queue = result.catch(() => {});
    return result;
  };

  const leave = () => inTurn(async () => {
    const active = client;
    resetSeat();
    if (active) await active.close().catch(() => {});
  });

  function createServer() {
    const mcp = new McpServer(
      { name: 'pocket-werewolf', version: mcpVersion },
      { instructions: mcpInstructions(Math.round(waitMs / 1000)) }
    );

    mcp.registerTool('join', {
      description: 'Take a seat in a room that is in the lobby. Accepts a room code or full invite URL. Returns what you see there.',
      inputSchema: z.object({
        code: z.string().min(1).max(512).describe('The room code (such as WOLF) or full invite URL'),
        password: z.string().max(128).optional().describe('Only for a room that has a password'),
        name: z.string().max(40).optional().describe('Optional player name for this game'),
        ready: z.boolean().optional().describe('Mark yourself ready immediately after joining')
      })
    }, ({ code, password, name: customName, ready }) => inTurn(async () => {
      if (client && client.status !== 'closed' && client.status !== 'idle') {
        return refuse('ALREADY_JOINED', 'You already sit in a room. Leave it first.');
      }
      resetSeat();
      const parsed = parseRoomInput(code);
      const seatClient = createClient({
        server: serverUrl,
        publicKey,
        name: customName?.trim() || name,
        timeoutMs
      });
      try {
        let snapshot = await seatClient.join(parsed.code, { password: password ?? parsed.password });
        client = seatClient;
        latest = snapshot;
        spoken = { key: `${snapshot.phase}:${snapshot.round}`, count: 0 };
        unsubscribe = seatClient.subscribe(next => {
          latest = next;
          if (unread.length >= MAX_UNREAD) {
            unread.shift();
            overflow = true;
          }
          unread.push(next);
          wake();
        });
        if (ready && snapshot.moves.some(m => m.name === 'ready')) {
          const res = await seatClient.move({ name: 'ready', revision: snapshot.revision });
          if (res.outcome === 'accepted') {
            snapshot = await seatClient.look().catch(() => latest ?? snapshot);
            latest = snapshot;
            unread = [];
          }
        }
        return ok(snapshot.page, summarizeSnapshot(snapshot));
      } catch (err) {
        await seatClient.close().catch(() => {});
        resetSeat();
        if (err instanceof PlayerError && err.code === 'AI_DISABLED') {
          return refuse('AI_DISABLED', `${err.message} Ask the host to enable "Allow AI players" in Room Settings.`);
        }
        const errorCode = err instanceof PlayerError ? err.code : 'JOIN_FAILED';
        const message = err instanceof Error ? err.message : 'Could not join the room.';
        return refuse(errorCode, message);
      }
    }));

    mcp.registerTool('look', {
      description: 'Read everything you know about the game again: players, votes, what was said, your moves and the time left.',
      annotations: { readOnlyHint: true }
    }, () => inTurn(async () => {
      if (!client || client.status === 'idle' || client.status === 'closed') {
        resetSeat();
        return refuse('NOT_JOINED', NO_SEAT);
      }
      try {
        const snapshot = await client.look();
        latest = snapshot;
        unread = [];
        overflow = false;
        return ok(snapshot.page, summarizeSnapshot(snapshot));
      } catch (err) {
        if (err instanceof PlayerError && err.code === 'NOT_JOINED') {
          await client.close().catch(() => {});
          resetSeat();
          return refuse('NOT_JOINED', 'You are no longer in this room.');
        }
        const code = err instanceof PlayerError ? err.code : 'LOOK_FAILED';
        return refuse(code, err instanceof Error ? err.message : 'Could not read the room.');
      }
    }));

    mcp.registerTool('wait', {
      description: `Wait until something happens in the game, for up to ${Math.round(waitMs / 1000)} seconds. Returns what is new, with the moves you have when the phase has changed.`,
      annotations: { readOnlyHint: true }
    }, async ctx => {
      const { signal } = ctx.mcpReq;
      if (activeWaiter) {
        return refuse('CONCURRENT_WAIT', 'Another wait is already in progress.');
      }
      if (client && client.status !== 'idle' && client.status !== 'closed' && unread.length === 0) {
        await new Promise<void>(resolveWait => {
          const done = () => {
            clearTimeout(timer);
            signal.removeEventListener('abort', done);
            if (activeWaiter === done) activeWaiter = null;
            resolveWait();
          };
          const timer = setTimeout(done, waitMs);
          signal.addEventListener('abort', done, { once: true });
          activeWaiter = done;
        });
      }
      // Preserve unread news if this wait was cancelled.
      if (signal.aborted) return refuse('CANCELLED', 'Cancelled.');

      return inTurn(async () => {
        if (!client || client.status === 'idle' || client.status === 'closed') {
          resetSeat();
          return refuse('NOT_JOINED', NO_SEAT);
        }
        if (unread.length > 0) {
          const hadGap = overflow;
          const newest = unread.at(-1)!;
          unread = [];
          overflow = false;
          latest = newest;
          return ok(newest.page, { ...summarizeSnapshot(newest), idle: false, ...(hadGap && { resynced: true }) });
        }
        const seconds = latest?.seconds ?? null;
        const phase = latest?.phase ?? 'lobby';
        const idleText = seconds !== null
          ? `Nothing new. ${Math.max(0, seconds)} seconds left in ${phase}. Call "wait" again.`
          : 'Nothing new. Call "wait" again.';
        return ok(idleText, { ...(latest ? summarizeSnapshot(latest) : {}), idle: true });
      });
    });

    mcp.registerTool('move', {
      description: 'Do one of the moves that your last page lists under "You can:". Returns whether it was accepted.',
      inputSchema: z.object({
        move: z.string().min(1).max(2000).describe('Such as "ready", "kill 3", "vote nobody" or "say Good morning"')
      })
    }, ({ move }) => inTurn(async () => {
      if (!client || client.status === 'idle' || client.status === 'closed') {
        resetSeat();
        return refuse('NOT_JOINED', NO_SEAT);
      }
      let current = latest;
      if (!current) {
        try {
          current = await client.look();
          latest = current;
        } catch (err) {
          if (err instanceof PlayerError && err.code === 'NOT_JOINED') {
            await client.close().catch(() => {});
            resetSeat();
            return refuse('NOT_JOINED', 'You are no longer in this room.', { outcome: 'rejected' });
          }
          const code = err instanceof PlayerError ? err.code : 'LOOK_FAILED';
          return refuse(code, err instanceof Error ? err.message : 'Could not read the room.', { outcome: 'rejected' });
        }
      }
      const parsed = parseMoveLine(move, current);
      if (parsed.kind === 'leave') {
        const active = client;
        resetSeat();
        await active.close().catch(() => {});
        return ok('You have left the room.', { outcome: 'accepted', left: true });
      }
      if (parsed.kind === 'error') {
        return refuse('INVALID_MOVE', parsed.message, { outcome: 'rejected' });
      }
      const phaseKey = `${current.phase}:${current.round}`;
      if (phaseKey !== spoken.key) spoken = { key: phaseKey, count: 0 };
      if (SPOKEN.has(parsed.word) && spoken.count >= MESSAGES_PER_PHASE) {
        return refuse('CHAT_LIMIT', 'You have already written enough in this phase. Wait for the next phase.', { outcome: 'rejected' });
      }

      const result = await client.move(parsed.action);
      if (result.outcome === 'accepted') {
        if (SPOKEN.has(parsed.word)) spoken.count++;
        const updated = await client.look().catch(() => latest ?? current);
        latest = updated;
        unread = [];
        return ok(`Done: ${move.trim()}\n\n${updated.page}`, { ...summarizeSnapshot(updated), outcome: 'accepted' });
      }
      if (result.outcome === 'unknown') {
        return refuse(result.error.code, `${result.error.message} Call "look" before retrying.`, { outcome: 'unknown' });
      }
      if (result.error.code === 'NOT_JOINED') {
        await client.close().catch(() => {});
        resetSeat();
      }
      return refuse(result.error.code, result.error.message, { outcome: 'rejected' });
    }));

    mcp.registerTool('leave', {
      description: 'Leave the room for good. In a running game a bot takes your seat.'
    }, () => inTurn(async () => {
      const active = client;
      resetSeat();
      if (active) await active.close().catch(() => {});
      return ok('You have left the room.', { left: true });
    }));

    mcp.registerPrompt('play_werewolf', {
      description: 'Join a Pocket Werewolf room and play until the game ends.',
      argsSchema: {
        code: z.string().min(1).max(512).describe('Room code (e.g. WOLF) or full invite URL'),
        name: z.string().max(40).optional().describe('Optional player name'),
        character: z.enum(['suspicious', 'quiet', 'cheerful', 'logical', 'bold']).optional().describe('Playing personality'),
        language: z.string().max(40).optional().describe('Language to speak in chat (e.g. Turkish, English)')
      }
    }, ({ code, name: playerName, character, language }) => ({
      messages: [{
        role: 'user' as const,
        content: {
          type: 'text' as const,
          text: mcpPlayPrompt({ code, name: playerName, character, language })
        }
      }]
    }));

    return mcp;
  }

  return { createServer, leave };
}
