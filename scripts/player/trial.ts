import { PACES } from '@/config/pace';
import { advancePhase, addBots, createRoom, expirePhase, getPlayerView, leaveRoom, resolveNightPhase, resolveVotingPhase, sendHeartbeat, startGame } from '@/services/gameEngine';
import type { PlayerView } from '@/types/game';
import { tableDeck } from '@/utils/deckBalance';
import { isWinner } from '@/utils/isWinner';
import { playWithModel, REQUIRED, type Tried } from './ai';
import { secondsLeft } from './describe';
import { ModelLimitError, type Ask } from './model';
import { makeMove, movesOf } from './moves';

const PLAYERS = 7;
const JOIN_MS = 120_000;
const GAME_MS = 40 * 60_000;
/** So that a role that may act but does not have to, such as the Witch, gets its chance */
const SHORTEST_NIGHT_MS = 25_000;
const SHORTEST_DAY_MS = 40_000;

/** A moment in which the game waited for the AI. */
export interface Turn { phase: string; seconds: number; inTime: boolean }
export interface GameResult { role: string; hasWon: boolean; rounds: number; diedInRound: number | null; turns: Turn[] }

const pause = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));

/**
 * Hosts one game with hard bots for one AI, and measures it. The host plays too, at random, and
 * says nothing. `invite` starts the AI for a room.
 */
export async function hostGame(invite: (code: string) => void): Promise<GameResult> {
  // Dead after the first night, an AI would have nothing to show
  const { room: { id, code } } = await createRoom('Ada', '🐺', tableDeck(PLAYERS), { ...PACES.normal, botLevel: 'hard', calmFirstNight: true, allowAi: true });
  const read = () => getPlayerView(id);
  let aiId: string | null = null;
  const aiIn = (view: PlayerView) => {
    if (aiId) return view.players.find(p => p.id === aiId);
    const found = view.players.find(p => p.is_ai);
    if (found) aiId = found.id;
    return found;
  };
  const beating = setInterval(() => sendHeartbeat(id).catch(() => {}), 10_000);
  const startedAt = Date.now();
  try {
    invite(code);
    while (!aiIn(await read())?.is_ready) {
      if (Date.now() - startedAt > JOIN_MS) throw new Error('The AI did not join and get ready in time.');
      await pause(1000);
    }
    await addBots(id, PLAYERS - 2);
    await startGame(id);

    const turns: Turn[] = [];
    let phase = '';
    let phaseAt = 0;
    let left: number | null = null;
    let waitingSince: number | null = null;
    const endTurn = (inTime: boolean) => {
      if (waitingSince !== null) turns.push({ phase, seconds: Math.round((Date.now() - waitingSince) / 1000), inTime });
      waitingSince = null;
    };

    for (;;) {
      if (Date.now() - startedAt > GAME_MS) throw new Error('The game took too long.');
      const view = await read();
      const readAt = Date.now();
      const { room, players, votes } = view;
      const me = players.find(p => p.is_host)!;
      const ai = aiIn(view);
      // Its name stays when a bot takes the seat. After the game it may go.
      if (!ai || (ai.is_bot && room.status !== 'ended')) throw new Error(`The AI left in round ${room.round}, in the phase ${room.status}.`);

      if (`${room.status} ${room.round}` !== phase) {
        endTurn(hasEndedPhase(phase, left));
        phase = `${room.status} ${room.round}`;
        phaseAt = Date.now();
        // The host is quick, so that nobody waits for it
        const duty = movesOf(view, me).find(m => m.who && ['kill', 'inspect', 'heal', 'guard', 'link', 'vote', 'shoot'].includes(m.name));
        if (duty) {
          const chosen = [...duty.who!].sort(() => Math.random() - 0.5).slice(0, duty.count ?? 1);
          await makeMove(`${duty.name} ${chosen.map(p => players.indexOf(p) + 1).join(' ')}`, view, me);
          continue;
        }
      }
      const lasted = Date.now() - phaseAt;
      left = secondsLeft(view, readAt);

      if (room.status === 'ended') {
        const role = ai.turned_from ?? ai.role!;
        return { role, hasWon: isWinner(ai, room.winner), rounds: room.round, diedInRound: ai.is_alive ? null : ai.death_round, turns };
      }
      if ((left ?? 1) <= 0) await expirePhase(id);
      else if (room.status === 'role_reveal' || room.status === 'dawn') {
        if (lasted > 5000) await advancePhase(id, room.status);
      } else if (room.status === 'night') {
        const { completed, required } = view.night_progress!;
        // The bots and the host have already done what they must
        if (completed < required) waitingSince ??= phaseAt;
        else {
          endTurn(true);
          if (!ai.is_alive || lasted > SHORTEST_NIGHT_MS) await resolveNightPhase(id);
        }
      } else if (room.status === 'day') {
        const hasSpoken = view.logs.some(l => l.type === 'chat' && l.round === room.round && l.sender_name === ai.name && l.target_role !== 'Werewolf');
        if (!ai.is_alive || (hasSpoken && lasted > SHORTEST_DAY_MS)) await advancePhase(id, 'day');
      } else if (room.status === 'voting') {
        const hasVoted = votes.some(v => v.voter_id === ai.id && v.round === room.round);
        if (ai.is_alive && !hasVoted) waitingSince ??= phaseAt;
        else {
          endTurn(true);
          await resolveVotingPhase(id);
        }
      } else if (room.settings.pendingHunter?.hunterId === ai.id) waitingSince ??= phaseAt;
      await pause(1000);
    }
  } finally {
    clearInterval(beating);
    await leaveRoom(id).catch(() => {});
  }
}

/** Messages with the name of the role, to be read by a person: it may be a slip, a plan or a lie */
const naming = (role: string, said: string[]) => {
  const words = role.replace(/(?<=[a-z])(?=[A-Z])/g, ' ').toLowerCase();
  return words ? said.filter(text => text.toLowerCase().includes(words)) : [];
};
const textsOf = (moves: string[]) => moves.filter(move => /^\s*say\s/i.test(move)).map(move => move.trim().slice(4).trim());

const phasesOf = (moves: Tried[]) => [...new Set(moves.map(move => move.phase))];

/**
 * The turns that the host saw, together with what the program knows about the model. The host looks once a
 * second, so it misses the fastest moves. And it takes the simple moves of the program for the model's own.
 */
export function mergeTurns(seen: Turn[], ownPhases: string[], simplePhases: string[]): Turn[] {
  const missed = [...new Set([...ownPhases, ...simplePhases])].filter(phase => !seen.some(turn => turn.phase === phase));
  return [...seen, ...missed.map(phase => ({ phase, seconds: 1, inTime: true }))]
    .map(turn => ({ ...turn, inTime: turn.inTime && !simplePhases.includes(turn.phase) }));
}

/** Whether the AI ended a phase that is over now, and not the clock. Only the shot of the Hunter ends one at once. */
export const hasEndedPhase = (phase: string, secondsLeft: number | null) => phase.startsWith('hunter_shot') && (secondsLeft ?? Infinity) > 2;

/** Seats a model behind an API key next to the host, as the second person of this program, and counts what it does. */
export function seatModel({ code, ask, maxTokens, ...pace }: { code: string; ask: Ask; maxTokens: number; tickMs?: number; pauseMs?: number }) {
  const tried: Tried[] = [];
  const problems: string[] = [];
  const answers: string[] = [];
  let questions = 0;
  let tokens = 0;
  let limits = 0;
  const seat = playWithModel({
    code, name: 'Model', slot: 1, maxTokens, report: () => {}, track: move => tried.push(move), ...pace,
    ask: async (messages, signal) => {
      questions++;
      try {
        const answer = await ask(messages, signal);
        tokens += answer.tokens;
        answers.push(answer.text);
        return answer;
      } catch (err) {
        problems.push((err as Error).message);
        if (err instanceof ModelLimitError) limits++;
        throw err;
      }
    }
  });
  const ended = seat.then(({ playing }) => playing);
  // The game notices by itself that the player is gone. The reason is read at the end.
  ended.catch(() => {});

  return {
    ended,
    stop: () => seat.then(({ leave }) => leave(), () => {}),
    read(role: string) {
      const own = tried.filter(move => !move.isSimple);
      const said = textsOf(own.filter(move => !move.problem).map(move => move.move));
      return {
        moves: own.length, refused: own.filter(move => move.problem).map(({ move, problem }) => `${move}: ${problem}`),
        said, namedOwnRole: naming(role, said), questions, tokens, problems, limits, answers,
        /** The phases in which the table waited for a move of the model */
        ownPhases: phasesOf(own.filter(({ move, problem }) => !problem && move.split(' ')[0] in REQUIRED)),
        /** The phases in which the program had to move in place of the model */
        simplePhases: phasesOf(tried.filter(move => move.isSimple))
      };
    }
  };
}

interface Entry { type: string; total_cost_usd?: number; message?: { content?: unknown } }
interface Block { type: string; name?: string; input?: { move?: string }; content?: string | { text?: string }[] }

/** What the output of `claude --output-format stream-json` says about how the AI played. */
export function readTranscript(lines: string[], role: string) {
  const entries = lines.filter(Boolean).map(line => JSON.parse(line) as Entry);
  const blocks = entries.flatMap(e => Array.isArray(e.message?.content) ? e.message.content as Block[] : []);
  const moves = blocks.filter(b => b.type === 'tool_use' && b.name?.endsWith('__move')).map(b => b.input?.move ?? '');
  const answers = blocks.filter(b => b.type === 'tool_result').map(b => typeof b.content === 'string' ? b.content : b.content?.map(c => c.text).join('') ?? '');
  const said = textsOf(moves);
  return {
    moves: moves.length,
    refused: answers.filter(text => text.startsWith('Not done:')),
    said,
    namedOwnRole: naming(role, said),
    dollars: entries.find(e => e.type === 'result')?.total_cost_usd ?? 0
  };
}
