import type { PlayerView } from '@/types/game';
import { ModelSetupError, type Ask, type Message } from './model';
import { movesOf, type Move } from './moves';
import { sitDown, type NewTable } from './play';
import { apiRules, CHARACTERS } from './prompts';

export { CHARACTERS };

/** Moves that choose someone or something, for which the model is asked as soon as they appear */
const CHOICES = ['kill', 'inspect', 'heal', 'guard', 'link', 'turn', 'betray', 'save', 'poison', 'vote', 'guilty', 'innocent', 'shoot', 'jail', 'last'];
/** The table waits for these. The value is what the player does if the model has no good answer. */
export const REQUIRED: Record<string, 'anyone' | 'nobody' | 'alone'> = {
  kill: 'anyone', inspect: 'anyone', heal: 'anyone', guard: 'anyone', link: 'nobody', vote: 'nobody', innocent: 'alone', shoot: 'nobody', done: 'alone'
};
/** What the model may do. The rest, such as "ready", happens by itself. */
const ALLOWED = [...CHOICES, 'say', 'pack', 'suspect', 'trust', 'ask', 'accuse', 'clear', 'reveal', 'done'];
const SPOKEN = ['say', 'pack', 'suspect', 'trust', 'ask', 'accuse', 'clear'];

/** Moves with a text. The others need numbers, and models like to add a reason to those. */
const WITH_TEXT = ['say', 'pack', 'last'];

const MESSAGES_PER_PHASE = 3;
const QUESTIONS_PER_PHASE = 6;
const LINES_PER_ANSWER = 4;
const ANSWER_MS = 25_000;
/** People need a moment to read what was said, and several messages are worth one question */
const PAUSE_BETWEEN_QUESTIONS_MS = 10_000;

const rules = (language?: string, character?: string) => apiRules({ linesPerAnswer: LINES_PER_ANSWER, language, character });

/** Conservative prompt-token estimate (~4 chars/token) used for pre-flight budget checks. */
export function estimatePromptTokens(messages: readonly Message[]): number {
  let chars = 0;
  for (const m of messages) chars += m.content.length;
  return Math.ceil(chars / 4);
}

function sanitizeMoveLine(line: string): string | null {
  const [, word, rest] = /^[\s>*`-]*([a-z]+)[`*:]*\s*(.*?)[\s`*]*$/i.exec(line) ?? [];
  const name = word?.toLowerCase();
  if (!name || !ALLOWED.includes(name)) return null;
  const what = WITH_TEXT.includes(name) ? rest.replace(/^"(.*)"$/, '$1')
    : (rest.match(/\d+|\bnobody\b/gi) ?? []).slice(0, name === 'link' ? 2 : 1).join(' ');
  return `${name} ${what}`.trim();
}

function extractStructuredMoves(stripped: string): string[] | null {
  const fenced = /```(?:json)?\s*([\s\S]*?)```/i.exec(stripped)?.[1]?.trim();
  const candidate = fenced ?? stripped.trim();
  if (!candidate.startsWith('{') && !candidate.startsWith('[')) return null;
  let parsed: unknown;
  try {
    parsed = JSON.parse(candidate);
  } catch {
    return null;
  }
  const rawItems: unknown[] = Array.isArray(parsed)
    ? parsed
    : (parsed && typeof parsed === 'object' && Array.isArray((parsed as { moves?: unknown }).moves))
      ? (parsed as { moves: unknown[] }).moves
      : (parsed && typeof parsed === 'object' && ('move' in parsed || 'action' in parsed))
        ? [parsed]
        : [];
  const lines: string[] = [];
  for (const item of rawItems) {
    if (typeof item === 'string') {
      const clean = sanitizeMoveLine(item);
      if (clean) lines.push(clean);
    } else if (item && typeof item === 'object') {
      const rec = item as { move?: unknown; action?: unknown; target?: unknown; targets?: unknown; text?: unknown };
      const head = typeof rec.action === 'string' ? rec.action : typeof rec.move === 'string' ? rec.move : '';
      if (!head) continue;
      let tail = '';
      if (typeof rec.text === 'string') tail = rec.text;
      else if (Array.isArray(rec.targets)) tail = rec.targets.map(String).join(' ');
      else if (rec.target !== undefined && rec.target !== null) tail = String(rec.target);
      const clean = sanitizeMoveLine(`${head} ${tail}`.trim());
      if (clean) lines.push(clean);
    }
    if (lines.length >= LINES_PER_ANSWER) break;
  }
  return lines.length > 0 ? lines : null;
}

/** The moves in an answer (structured JSON or plain lines). Everything else, such as thoughts, is left out. */
export function readMoves(text: string): string[] {
  const stripped = text.replace(/<think>[\s\S]*?(<\/think>|$)/gi, '');
  const structured = extractStructuredMoves(stripped);
  if (structured) return structured;
  return stripped.split('\n').flatMap(line => {
    const clean = sanitizeMoveLine(line);
    return clean ? [clean] : [];
  }).slice(0, LINES_PER_ANSWER);
}

/** What the player does without the model, so that nobody has to wait. */
function simpleMove({ name, who, nobody }: Move, view: PlayerView): string {
  if (REQUIRED[name] === 'alone') return name;
  if (REQUIRED[name] === 'nobody' && nobody) return `${name} nobody`;
  return `${name} ${view.players.indexOf(who![Math.floor(Math.random() * who!.length)]) + 1}`;
}

/** A move that was tried, for the trial. `problem` is empty if it worked. */
export interface Tried { phase: string; move: string; problem: string; isSimple: boolean }

interface Options {
  /** The room to join, or a table to open, where it hosts one game */
  code: string | NewTable;
  name: string;
  password?: string;
  ask: Ask;
  /** The most tokens for one game. After that it plays simple moves. */
  maxTokens: number;
  language?: string;
  /** One of CHARACTERS */
  character?: string;
  slot?: number;
  /** What the person at the computer may read. It gives away no secrets of the game. */
  report: (text: string) => void;
  /** Everything, with the role and the moves of the model */
  reveal?: (text: string) => void;
  track?: (tried: Tried) => void;
  /** How long to wait between two looks at the game, between two questions, and before it moves the game on as the host, for tests */
  tickMs?: number;
  pauseMs?: number;
  hostPauseMs?: number;
}

/** Seats a model in a room and lets it play until it leaves. */
export async function playWithModel({ code, name, password, ask, maxTokens, language, character, slot, report, reveal = () => {}, track = () => {}, tickMs = 1000, pauseMs = PAUSE_BETWEEN_QUESTIONS_MS, hostPauseMs = 8000 }: Options) {
  const seat = await sitDown({ code, name, password, slot, tell: text => {
    reveal(text);
    if (/^(Problem|You are no longer|Everyone else)/.test(text)) report(text);
  } });
  let phase = { key: '', since: 0, offered: new Set<string>(), unsent: new Set<string>(), seen: new Set<string>(), questions: 0, messages: 0 };
  let askedAt = 0;
  let tokens = 0;
  let isOver = false;
  void seat.finished.then(() => { isOver = true; });

  const keyOf = ({ room }: PlayerView, id: string) => {
    const { court, condemned, runoff, speakers } = room.settings;
    return JSON.stringify([room.status, room.round, court, condemned, runoff, speakers?.[0] === id]);
  };
  /** Once for each game, also if the player leaves in the middle of it */
  const reportUse = () => {
    if (tokens > 0) report(`It used ${tokens} tokens in this game.`);
    tokens = 0;
  };
  const isStillNow = (key: string) => {
    const { view, me } = seat.state();
    return !isOver && keyOf(view, me.id) === key;
  };

  async function tryMove(move: string, isSimple = false) {
    const { room } = seat.state().view;
    const problem = await seat.type(move) || '';
    track({ phase: `${room.status} ${room.round}`, move, problem, isSimple });
    return problem;
  }

  /** Moves that did not arrive are tried again at the next look, because the table waits for them. */
  async function makeSimpleMoves(moves: Move[]) {
    const { key } = phase;
    for (const move of moves) {
      if (!isStillNow(key)) return;
      if (await tryMove(simpleMove(move, seat.state().view), true)) phase.unsent.add(move.name);
      else phase.unsent.delete(move.name);
    }
  }

  /** Asks the model and does what it says. */
  async function decide(required: Move[]) {
    const { key } = phase;
    const open = new Map(required.map(move => [move.name, move]));
    const settle = (move: string) => {
      open.delete(move);
      if (move === 'guilty') open.delete('innocent');
    };
    const messages: Message[] = [{ role: 'system', content: rules(language, character) }, { role: 'user', content: seat.state().page }];

    for (let attempt = 0; attempt < 2 && tokens < maxTokens; attempt++) {
      const promptEstimate = estimatePromptTokens(messages);
      if (tokens + promptEstimate > maxTokens) {
        report(`The limit of ${maxTokens} tokens for this game is reached. From now on it makes simple moves and says nothing.`);
        tokens = maxTokens;
        break;
      }
      const { seconds } = seat.state();
      const time = Math.min(ANSWER_MS, seconds === null ? Infinity : (seconds - 5) * 1000);
      if (time <= 0) break;
      const problems: string[] = [];
      let text = '';
      try {
        const answer = await ask(messages, AbortSignal.timeout(time));
        text = answer.text;
        tokens += answer.tokens;
        reveal(`The model answers: ${text}`);
        if (tokens >= maxTokens) report(`The limit of ${maxTokens} tokens for this game is reached. From now on it makes simple moves and says nothing.`);
      } catch (err) {
        if (err instanceof ModelSetupError) throw err;
        problems.push((err as Error).message);
        report(`Problem: ${(err as Error).message}`);
      }
      // The game did not wait, so the answer is for a moment that is over
      if (!isStillNow(key)) return;
      for (const line of readMoves(text)) {
        const word = line.split(' ')[0];
        if (SPOKEN.includes(word) && phase.messages++ >= MESSAGES_PER_PHASE) continue;
        const problem = await tryMove(line);
        if (problem) problems.push(problem);
        else settle(word);
        if (!isStillNow(key)) return;
      }
      if (open.size === 0) return;
      messages.splice(2, Infinity, { role: 'assistant', content: text || '(no answer)' }, {
        role: 'user', content: `${problems.join('\n')}\nThe others are waiting for you. Answer now with one of these moves: ${[...open.keys()].join(', ')}.`.trim()
      });
    }

    // Naming the move would tell the person at the computer the role
    if (open.size > 0 && isStillNow(key)) report('No usable answer, so it made a simple move.');
    await makeSimpleMoves([...open.values()]);
  }

  async function step() {
    const { view, me } = seat.state();
    const { room, logs } = view;
    const key = keyOf(view, me.id);
    if (key !== phase.key) {
      if (room.status !== 'lobby') begin();
      if (room.status === 'ended') reportUse();
      phase = { key, since: Date.now(), offered: new Set(), unsent: new Set(), seen: new Set(logs.map(log => log.id)), questions: 0, messages: 0 };
    }
    const moves = movesOf(view, me);
    const lasted = Date.now() - phase.since;

    if (me.is_host) {
      if (typeof code !== 'string') {
        if (room.status === 'ended') return seat.leave();
        if (room.status === 'lobby') {
          if (!me.is_ready) await seat.type('ready');
          else if (view.players.length >= code.people + code.bots && view.players.every(p => p.is_ready || p.is_bot)) await seat.type('next');
          return;
        }
      }
      // A person has to decide when a game starts
      if (room.status === 'lobby' || room.status === 'ended') {
        report('Everyone who could host has left, so it leaves too.');
        return seat.leave();
      }
      const patience = room.status === 'day' ? (room.phase_end_time ? Infinity : 120_000) : room.status === 'hunter_shot' ? 30_000 : hostPauseMs;
      if (lasted > patience && moves.some(m => m.name === 'next')) {
        phase.since = Date.now();
        await seat.type('next');
        return;
      }
    }
    if (moves.some(m => m.name === 'ready')) {
      await seat.type('ready');
      return;
    }
    if (!me.is_alive && room.status !== 'hunter_shot') return;

    const unsent = moves.filter(m => phase.unsent.has(m.name));
    if (unsent.length > 0) return makeSimpleMoves(unsent);

    const { speakers } = room.settings;
    const isMyTurn = speakers?.[0] === me.id;
    const canTalk = room.status === 'day' && (!speakers?.length || isMyTurn) && phase.messages < MESSAGES_PER_PHASE;
    const fresh = moves.filter(m => (CHOICES.includes(m.name) || m.name === 'done') && !phase.offered.has(m.name));
    const news = logs.filter(log => log.type === 'chat' && log.sender_id !== me.id && !phase.seen.has(log.id));
    const isAnswerDue = canTalk && (phase.questions === 0 || news.length > 0)
      && phase.questions < QUESTIONS_PER_PHASE && Date.now() - askedAt >= pauseMs && tokens < maxTokens;
    if (fresh.length === 0 && !isAnswerDue) return;

    fresh.forEach(m => phase.offered.add(m.name));
    logs.forEach(log => phase.seen.add(log.id));
    phase.questions++;
    await decide(fresh.filter(m => m.name in REQUIRED));
    askedAt = Date.now();
  }

  let begin = () => {};
  /** Resolves when the game has begun. Before that, whoever joins takes a seat. */
  const started = new Promise<void>(resolve => { begin = resolve; });
  const playing = (async () => {
    while (!isOver) {
      try {
        await step();
      } catch (err) {
        // Without a word to the others, they would wait for this player
        await seat.leave().catch(() => {});
        throw err;
      }
      await Promise.race([seat.finished, new Promise(resolve => setTimeout(resolve, tickMs))]);
    }
    reportUse();
  })();
  return { leave: () => seat.leave(), playing, started, code: seat.code };
}
