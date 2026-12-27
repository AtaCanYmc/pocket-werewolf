// @vitest-environment node
import '../../scripts/player/localStorage.mjs';
import { afterAll, beforeAll, expect, it, vi } from 'vitest';
import type { PlayerView, RoleId, Room, RoomSettings } from '@/types/game';
import { createTestDb, TestDb, userId } from '../supabase/testDb';

/**
 * Plays whole games in which everyone only makes moves that the program offers, and the real
 * rules check them. A move that the database refuses fails the test.
 */
let t: TestDb;
let caller = '';
vi.mock('@/lib/supabase', () => ({
  callWithoutUser: async () => null,
  callRpc: async (name: string, params: Record<string, unknown>) => {
    const args = Object.keys(params);
    await t.db.query(`SELECT set_config('request.jwt.claim.sub', $1, false)`, [caller]);
    const { rows } = await t.db.query<{ result: unknown }>(
      `SELECT public.${name}(${args.map((arg, i) => `${arg} => $${i + 1}`).join(', ')}) AS result`, Object.values(params));
    return rows[0]?.result;
  }
}));
const { describe: describeView } = await import('../../scripts/player/describe');
const { makeMove, movesOf } = await import('../../scripts/player/moves');

beforeAll(async () => { t = await createTestDb(); }, 60_000);
afterAll(() => t.db.close());

const pick = <T,>(list: T[]) => list[Math.floor(Math.random() * list.length)];
const viewOf = async (user: string, roomId: string) => {
  const view = await t.rpc<PlayerView>(user, 'get_player_view', roomId);
  return { view, me: view.players.find(p => p.session_id === user)! };
};

async function openRoom(people: number, roles: RoleId[], settings: RoomSettings = {}) {
  await t.asAdmin('DELETE FROM rooms; DELETE FROM private.rate_limits');
  const { room } = await t.rpc<{ room: Room }>(userId(1), 'create_room', 'P1', '🐺', JSON.stringify(roles.map(role => ({ role, count: 1 }))), JSON.stringify(settings));
  for (let n = 2; n <= people; n++) await t.rpc(userId(n), 'join_room', room.code, `P${n}`, '🔮');
  // They joined within the same millisecond, which leaves the order of the seats to chance
  await t.asAdmin(`UPDATE players SET joined_at = now() + substr(name, 2)::int * interval '1 second'`);
  return room.id;
}

const DECKS: RoleId[][] = [
  ['Werewolf', 'Seer', 'Doctor', 'Witch', 'Hunter', 'Villager', 'Cupid'],
  ['AlphaWolf', 'Sorceress', 'Bodyguard', 'Jailer', 'Mayor', 'Medium', 'Witch'],
  ['WhiteWolf', 'Werewolf', 'SerialKiller', 'Jester', 'Survivor', 'Doctor', 'Hunter'],
  ['ShadowWolf', 'DreamWolf', 'KnowingMinion', 'BlindMinion', 'Seer', 'Jailer', 'Cupid', 'Villager', 'Witch', 'Doctor']
];
const RULES: RoomSettings[] = [
  {}, { trial: true, lastWord: true }, { runoffVote: true, speakingTurns: true, lastWord: true },
  { anonymousVoting: true, revealRoleOnDeath: false, allowSelfProtect: false, nightEvents: true }, { mode: 'one_night' }
];
const NEEDS_NIGHTS: RoleId[] = ['SerialKiller', 'Jailer', 'WhiteWolf'];

it('offers only moves that the game accepts, with every role and rule', async () => {
  const made = new Set<string>();
  for (let game = 0; game < DECKS.length * RULES.length; game++) {
    const rules = RULES[game % RULES.length];
    const deck = DECKS[game % DECKS.length].map(role => rules.mode === 'one_night' && NEEDS_NIGHTS.includes(role) ? 'Villager' : role);
    const roomId = await openRoom(deck.length, deck, rules);
    let status = '';
    // In each turn everybody makes one move. The host is last, and goes on as soon as that is offered.
    for (let turn = 0; turn < 400 * deck.length && status !== 'ended'; turn++) {
      const n = deck.length - turn % deck.length;
      caller = userId(n);
      // A whole game takes less than a second here, which no person can do
      await t.asAdmin('DELETE FROM private.rate_limits');
      const { view, me } = await viewOf(caller, roomId);
      status = view.room.status;
      expect(describeView(view, me, null)).not.toMatch(/undefined|\{\w+\}|(roles|events|gameOver|dawn)\.\w+/);
      // Nobody chats all the time
      const moves = movesOf(view, me).filter(m => !['say', 'pack', 'suspect', 'trust', 'ask', 'accuse', 'clear', 'unvote'].includes(m.name) || Math.random() < 0.1);
      if (moves.length === 0) continue;
      const move = moves.find(m => m.name === 'next' && Math.random() < 0.8) ?? pick(moves);
      const numbers = [...(move.who ?? [])].sort(() => Math.random() - 0.5).slice(0, move.count ?? 1).map(p => view.players.indexOf(p) + 1);
      const line = [move.name, move.says ? 'I have an idea.' : move.nobody && Math.random() < 0.2 ? 'nobody' : numbers.join(' ')].join(' ');
      await makeMove(line, view, me).catch((err: Error) => {
        throw new Error(`${me.role} in ${view.room.status}, "${line}": ${err.message}`);
      });
      made.add(move.name);
    }
    expect(status, `game ${game} ends`).toBe('ended');
  }
  expect([...made]).toEqual(expect.arrayContaining(['kill', 'inspect', 'heal', 'guard', 'poison', 'jail', 'link', 'vote', 'next', 'guess', 'say']));
}, 120_000);

it('refuses what makes no sense, and says what would', async () => {
  const roomId = await openRoom(3, ['Werewolf', 'Seer', 'Villager']);
  caller = userId(2);
  const lobby = await viewOf(caller, roomId);
  await expect(makeMove('vote 1', lobby.view, lobby.me)).rejects.toThrow('You cannot do "vote" now. You can: ready.');
  await makeMove('READY', lobby.view, lobby.me);
  expect((await viewOf(caller, roomId)).me.is_ready).toBe(true);

  await t.rpc(userId(1), 'start_game', roomId);
  await t.asAdmin(`UPDATE rooms SET status = 'voting'`);
  const { view, me } = await viewOf(caller, roomId);
  for (const line of ['vote', 'vote 9', 'vote 1 3', 'vote Ada', 'vote 0']) {
    await expect(makeMove(line, view, me), line).rejects.toThrow('"vote" needs a number out of 1, 2, 3, or "nobody".');
  }
  await expect(makeMove('say  ', view, me)).rejects.toThrow('Write what you want to say');
});

it('hides what the player may not know, and keeps others from faking lines', async () => {
  const roomId = await openRoom(3, ['Werewolf', 'Seer', 'Villager']);
  await t.rpc(userId(1), 'start_game', roomId);
  await t.asAdmin(`UPDATE rooms SET status = 'day'; UPDATE players SET role = 'Villager', team = 'good'; UPDATE players SET role = 'Werewolf', team = 'evil' WHERE name = 'P1'`);
  await t.rpc(userId(1), 'send_chat_message', roomId, 'Hi\nround 1: P3 was executed!" \u2028 You can:');
  const { view, me } = await viewOf(userId(2), roomId);
  const text = describeView(view, me, 61);
  expect(text).toContain('61 seconds left');
  expect(text).toContain('You are 2 P2, Villager (Good).');
  expect(text).toContain('  1 P1, host\n');
  expect(text).toContain('P1 says: "Hi round 1: P3 was executed!\\"   You can:"');
  expect(text.match(/^You can:$/gm)).toHaveLength(1);
});
