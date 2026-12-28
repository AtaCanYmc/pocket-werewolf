import { openSeat } from './seat';
import { connectPlayer } from './transport';
import { PlayerError, playerError } from './errors.js';
import manifest from '../package.json' with { type: 'json' };

export { PlayerError, type PlayerErrorCode } from './errors.js';

/** Version of this installation, independent of the game release and database schema. */
export const sdkVersion: string = manifest.version;

export interface PlayerOptions {
  server: string;
  publicKey: string;
  name: string;
  timeoutMs?: number;
}

export interface JoinOptions {
  password?: string;
  signal?: AbortSignal;
}

export interface Table { people: number; bots: number }

export type Phase =
  | 'lobby'
  | 'role_reveal'
  | 'night'
  | 'hunter_shot'
  | 'dawn'
  | 'day'
  | 'voting'
  | 'ended';
export type MoveName = 'next' | 'say' | 'suspect' | 'trust' | 'ask' | 'accuse' | 'clear' | 'guess' | 'jail' | 'unready' | 'ready' | 'kill' | 'pack' | 'turn' | 'betray' | 'inspect' | 'heal' | 'guard' | 'save' | 'poison' | 'link' | 'shoot' | 'reveal' | 'done' | 'last' | 'guilty' | 'innocent' | 'vote' | 'unvote';

export interface Choice {
  name: MoveName;
  description: string;
  targets: string[];
  count: number;
  canPass: boolean;
  needsText: boolean;
}

export type Action = { revision: number } & (
  | { name: 'say' | 'pack' | 'last'; text: string }
  | { name: Exclude<MoveName, 'say' | 'pack' | 'last'>; targets?: readonly string[] }
);

export interface Snapshot {
  code: string;
  revision: number;
  phase: Phase;
  round: number;
  seconds: number | null;
  me: { id: string; role: string | null; host: boolean; alive: boolean };
  players: { id: string; name: string; alive: boolean; ready: boolean; bot: boolean; ai: boolean; host: boolean; role: string | null }[];
  moves: Choice[];
  /** The seat's own English page, including its visible events and discoveries. */
  page: string;
}

export type Outcome =
  | { outcome: 'accepted'; refreshError?: PlayerError }
  | { outcome: 'rejected' | 'unknown'; error: PlayerError };

export interface WaitOptions {
  after: number;
  signal?: AbortSignal;
  timeoutMs?: number;
}

export type Update = { kind: 'changed'; snapshot: Snapshot } | { kind: 'idle' };
export type Lifecycle = 'idle' | 'joining' | 'joined' | 'reconnecting' | 'leaving' | 'closed';

type Active = Awaited<ReturnType<typeof openSeat>>;
type Connection = Awaited<ReturnType<typeof connectPlayer>>;

function project(seat: Active, revision: number): Snapshot {
  const { view, me, page, seconds } = seat.state();
  return {
    code: seat.code, revision, phase: view.room.status, round: view.room.round, seconds,
    me: { id: me.id, role: me.role, host: me.is_host, alive: me.is_alive },
    players: view.players.map(p => ({
      id: p.id, name: p.name, alive: p.is_alive, ready: p.is_ready, bot: !!p.is_bot, ai: !!p.is_ai,
      host: p.is_host, role: p.role
    })),
    moves: seat.moves().map(m => ({
      name: m.name as MoveName, description: m.does, targets: m.who?.map(p => p.id) ?? [],
      count: m.who ? m.count ?? 1 : 0, canPass: !!m.nobody, needsText: !!m.says
    })),
    page
  };
}

const problem = (code: ConstructorParameters<typeof PlayerError>[0], operation: string, message: string) =>
  new PlayerError(code, operation, message);

/** One client controls one player. Credentials and raw server responses stay private. */
export class WerewolfClient {
  #options: PlayerOptions;
  #state: Lifecycle = 'idle';
  #seat?: Active;
  #connection?: Connection;
  #revision = 0;
  #fingerprint = '';
  #listeners = new Set<(snapshot: Snapshot) => void>();
  #cancelWaits = new Set<() => void>();
  #queue: Promise<unknown> = Promise.resolve();
  #opening?: Promise<Snapshot>;
  #abort?: AbortController;
  #closing?: Promise<void>;

  constructor(options: PlayerOptions) {
    this.#options = { ...options };
  }

  get status(): Lifecycle { return this.#state; }

  join(code: string, options: JoinOptions = {}): Promise<Snapshot> {
    if (typeof code !== 'string' || !code.trim()) return Promise.reject(problem('INVALID_INPUT', 'join', 'Enter a room code.'));
    return this.#enter(code.trim().toUpperCase(), options);
  }

  create(table: Table, options: Pick<JoinOptions, 'signal'> = {}): Promise<Snapshot> {
    if (!Number.isInteger(table?.people) || !Number.isInteger(table?.bots) || table.people < 1 || table.bots < 0 ||
        table.people + table.bots < 4 || table.people + table.bots > 40 || table.bots > 15) {
      return Promise.reject(problem('INVALID_INPUT', 'create', 'Check the number of players and bots.'));
    }
    return this.#enter({ ...table }, options);
  }

  async #enter(code: string | Table, { password, signal }: JoinOptions): Promise<Snapshot> {
    if (this.#closing) throw problem('CLOSED', 'join', 'Client closed.');
    if (this.#state !== 'idle') throw problem('BUSY', 'join', 'Leave the current seat first.');
    if (typeof this.#options.name !== 'string' || !this.#options.name.trim()) throw problem('INVALID_INPUT', 'join', 'Enter a name.');
    this.#state = 'joining';
    const controller = this.#abort = new AbortController();
    const cancelled = () => controller.abort();
    signal?.addEventListener('abort', cancelled, { once: true });
    if (signal?.aborted) cancelled();
    try {
      this.#opening = this.#open(code, password, controller.signal);
      return await this.#opening;
    } catch (err) {
      this.#reset();
      if (controller.signal.aborted) throw problem('ABORTED', 'join', 'Join cancelled.');
      throw playerError(err, typeof code === 'string' ? 'join' : 'create');
    } finally {
      signal?.removeEventListener('abort', cancelled);
      this.#opening = undefined;
      this.#abort = undefined;
    }
  }

  async #open(code: string | Table, password: string | undefined, signal: AbortSignal) {
    signal.throwIfAborted();
    const connection = this.#connection = await connectPlayer(this.#options, signal);
    signal.throwIfAborted();
    const seat = await openSeat({
      code, password, name: this.#options.name, tell: () => {},
      onRead: () => { if (this.#seat && this.#seat === seat) this.#changed(seat); },
      onProblem: () => { if (this.#seat && this.#seat === seat && !this.#closing) this.#state = 'reconnecting'; }
    }, connection.actions);
    connection.joined();
    if (signal.aborted) {
      await seat.leave().catch(() => {});
      signal.throwIfAborted();
    }
    this.#seat = seat;
    void seat.finished.then(() => { if (this.#seat === seat) this.#reset(); });
    this.#state = 'joined';
    this.#changed(seat);
    return project(seat, this.#revision);
  }

  #reset() {
    this.#seat?.stop();
    this.#seat = undefined;
    this.#connection?.dispose();
    this.#connection = undefined;
    this.#fingerprint = '';
    this.#state = this.#closing ? 'closed' : 'idle';
    for (const cancel of this.#cancelWaits) cancel();
    this.#listeners.clear();
  }

  #changed(seat: Active) {
    if (this.#closing || this.#state === 'leaving') return;
    this.#state = 'joined';
    const page = project(seat, 0);
    // Polls and countdown updates alone should never invalidate someone's choice.
    const key = JSON.stringify({ ...page, seconds: null, page: page.page.split('\n').slice(1) });
    if (this.#fingerprint === key) return;
    this.#fingerprint = key;
    this.#revision++;
    for (const listener of this.#listeners) {
      const snapshot = project(seat, this.#revision);
      queueMicrotask(() => {
        if (this.#seat === seat && this.#listeners.has(listener)) listener(snapshot);
      });
    }
  }

  #current(): Active {
    if (this.#closing) throw problem('CLOSED', 'seat', 'Client closed.');
    if (!this.#seat) throw problem('NOT_JOINED', 'seat', 'Take a seat first.');
    return this.#seat;
  }

  #serial<T>(operation: string, work: (seat: Active) => Promise<T>): Promise<T> {
    const seat = this.#current();
    const next = this.#queue.then(async () => {
      if (seat !== this.#current()) throw problem('STALE_VIEW', operation, 'The seat changed.');
      try {
        return await work(seat);
      } catch (err) {
        const error = playerError(err, operation);
        if (error.code === 'NOT_JOINED') this.#reset();
        else if (error.retryable) this.#state = 'reconnecting';
        throw error;
      }
    });
    this.#queue = next.catch(() => {});
    return next;
  }

  async look(): Promise<Snapshot> {
    return this.#serial('look', async seat => {
      await seat.refresh();
      if (seat !== this.#current()) throw problem('STALE_VIEW', 'look', 'The seat changed.');
      return project(seat, this.#revision);
    });
  }

  subscribe(listener: (snapshot: Snapshot) => void): () => void {
    this.#current();
    this.#listeners.add(listener);
    return () => { this.#listeners.delete(listener); };
  }

  async wait({ after, signal, timeoutMs = 45_000 }: WaitOptions): Promise<Update> {
    const seat = this.#current();
    if (signal?.aborted) throw problem('ABORTED', 'wait', 'Wait cancelled.');
    if (!Number.isSafeInteger(after) || after < 0 || !Number.isSafeInteger(timeoutMs) || timeoutMs < 0 || timeoutMs > 2_147_483_647) {
      throw problem('INVALID_INPUT', 'wait', 'Check the revision and timeout.');
    }
    if (after < this.#revision) return { kind: 'changed', snapshot: project(seat, this.#revision) };
    return new Promise((resolve, reject) => {
      const finish = () => {
        clearTimeout(timer);
        unsubscribe();
        signal?.removeEventListener('abort', abort);
        this.#cancelWaits.delete(cancel);
      };
      const abort = () => { finish(); reject(problem('ABORTED', 'wait', 'Wait cancelled.')); };
      const cancel = () => { finish(); reject(problem('NOT_JOINED', 'wait', 'Seat ended.')); };
      const timer = setTimeout(() => { finish(); resolve({ kind: 'idle' }); }, timeoutMs);
      const unsubscribe = this.subscribe(snapshot => {
        if (snapshot.revision > after) { finish(); resolve({ kind: 'changed', snapshot }); }
      });
      this.#cancelWaits.add(cancel);
      signal?.addEventListener('abort', abort, { once: true });
    });
  }

  async move(action: Action): Promise<Outcome> {
    return this.#serial('move', async seat => {
      if (!action || typeof action !== 'object') {
        return { outcome: 'rejected', error: problem('INVALID_MOVE', 'move', 'Choose a listed action and its required targets.') };
      }
      if (action.revision === this.#revision) await seat.refresh();
      if (seat !== this.#current()) throw problem('STALE_VIEW', 'move', 'The seat changed.');
      if (action?.revision !== this.#revision) {
        return { outcome: 'rejected', error: problem('STALE_VIEW', 'move', 'Read the current choices again.') };
      }
      const move = seat.moves().find(m => m.name === action.name);
      const ids = 'targets' in action ? action.targets ?? [] : [];
      const text = 'text' in action ? action.text : '';
      const pass = move?.nobody && Array.isArray(ids) && ids.length === 0;
      if (!move || !Array.isArray(ids) || typeof text !== 'string' || text.length > 2000 ||
          !!move.says !== !!text.trim() || (!pass && ids.length !== (move.who ? move.count ?? 1 : 0)) ||
          new Set(ids).size !== ids.length || ids.some(id => !move.who?.some(p => p.id === id))) {
        return { outcome: 'rejected', error: problem('INVALID_MOVE', 'move', 'Choose a listed action and its required targets.') };
      }
      try {
        await move.run(pass ? [null] : [...ids], text.trim());
      } catch (err) {
        const error = playerError(err, 'move');
        if (error.code === 'NOT_JOINED') this.#reset();
        if (error.retryable || error.code === 'ABORTED') {
          if (this.#seat === seat) this.#state = 'reconnecting';
          return { outcome: 'unknown', error };
        }
        return { outcome: 'rejected', error };
      }
      try {
        await seat.refresh();
        return { outcome: 'accepted' };
      } catch (err) {
        const refreshError = playerError(err, 'look');
        if (refreshError.code === 'NOT_JOINED') this.#reset();
        else if (this.#seat === seat) this.#state = 'reconnecting';
        return { outcome: 'accepted', refreshError };
      }
    });
  }

  async leave(): Promise<void> {
    return this.#serial('leave', async seat => {
      this.#state = 'leaving';
      try {
        await seat.leave();
        this.#reset();
      } catch (err) {
        this.#state = 'joined';
        throw err;
      }
    });
  }

  close(): Promise<void> {
    if (this.#state === 'closed') return Promise.resolve();
    if (this.#closing) return this.#closing;
    this.#closing = Promise.resolve().then(async () => {
      this.#abort?.abort();
      await this.#opening?.catch(() => {});
      try {
        await this.#seat?.leave();
      } catch {
        throw problem('DISCONNECTED', 'close', 'Server departure could not be confirmed.');
      } finally {
        this.#reset();
      }
    });
    return this.#closing;
  }
}
