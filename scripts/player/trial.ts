import { PACES } from '@/config/pace';
import { advancePhase, addBots, createRoom, expirePhase, getPlayerView, leaveRoom, resolveNightPhase, resolveVotingPhase, sendHeartbeat, startGame } from '@/services/gameEngine';
import type { PlayerView } from '@/types/game';
import { tableDeck } from '@/utils/deckBalance';
import { isWinner } from '@/utils/isWinner';
import { secondsLeft } from './describe';
import { makeMove, movesOf } from './moves';

const PLAYERS = 7;
const JOIN_MS = 120_000;
const GAME_MS = 40 * 60_000;
/** So that a role that may act but does not have to, such as the Witch, gets its chance */
const SHORTEST_NIGHT_MS = 25_000;
const SHORTEST_DAY_MS = 40_000;

/** A moment in which the game waited for the AI. */
interface Turn { phase: string; seconds: number; inTime: boolean }
export interface GameResult { role: string; hasWon: boolean; rounds: number; diedInRound: number | null; turns: Turn[] }

const pause = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));

/**
 * Hosts one game with hard bots for one AI, and measures it. The host plays too, at random, and
 * says nothing. `invite` starts the AI for a room.
 */
export async function hostGame(invite: (code: string) => void): Promise<GameResult> {
  // Dead after the first night, an AI would have nothing to show
  const { room: { id, code } } = await createRoom('Ada', '🐺', tableDeck(PLAYERS), { ...PACES.normal, botLevel: 'hard', calmFirstNight: true });
  const read = () => getPlayerView(id);
  const aiIn = (view: PlayerView) => view.players.find(p => p.name.endsWith('(AI)'));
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
        // Time ran out while the game waited
        endTurn(false);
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

      if (room.status === 'ended') {
        const role = ai.turned_from ?? ai.role!;
        return { role, hasWon: isWinner(ai, room.winner), rounds: room.round, diedInRound: ai.is_alive ? null : ai.death_round, turns };
      }
      if ((secondsLeft(view, readAt) ?? 1) <= 0) await expirePhase(id);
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

interface Entry { type: string; total_cost_usd?: number; message?: { content?: unknown } }
interface Block { type: string; name?: string; input?: { move?: string }; content?: string | { text?: string }[] }

/** What the output of `claude --output-format stream-json` says about how the AI played. */
export function readTranscript(lines: string[], role: string) {
  const entries = lines.filter(Boolean).map(line => JSON.parse(line) as Entry);
  const blocks = entries.flatMap(e => Array.isArray(e.message?.content) ? e.message.content as Block[] : []);
  const moves = blocks.filter(b => b.type === 'tool_use' && b.name?.endsWith('__move')).map(b => b.input?.move ?? '');
  const answers = blocks.filter(b => b.type === 'tool_result').map(b => typeof b.content === 'string' ? b.content : b.content?.map(c => c.text).join('') ?? '');
  const said = moves.filter(move => /^\s*say\s/i.test(move)).map(move => move.trim().slice(4).trim());
  const words = role.replace(/(?<=[a-z])(?=[A-Z])/g, ' ').toLowerCase();
  return {
    moves: moves.length,
    refused: answers.filter(text => text.startsWith('Not done:')),
    said,
    /** To be read by a person: it may be a slip, a plan or a lie */
    namedOwnRole: said.filter(text => text.toLowerCase().includes(words)),
    dollars: entries.find(e => e.type === 'result')?.total_cost_usd ?? 0
  };
}
