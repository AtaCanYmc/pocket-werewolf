// @vitest-environment node
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { GameMode, NightAction, Player, PlayerView, Room, Vote } from '@/types/game';
import { middleCount } from '@/config/houseRules';
import { surpriseDeck } from '@/utils/deckBalance';
import { isWinner } from '@/utils/isWinner';
import { createTestDb, TestDb, userId } from './testDb';

/**
 * Plays whole games with random moves, many of them not allowed, and checks after
 * every move what must hold in any game. The database deals the roles, so a run
 * cannot be repeated exactly; a failure lists the players and every move instead.
 * For a longer search: RANDOM_GAMES=2000 npx vitest run tests/supabase/randomGames.test.ts
 */
const GAMES = Number(process.env.RANDOM_GAMES ?? 24);
const PEOPLE = 5;
const ACTIONS = ['werewolf_kill', 'seer_inspect', 'doctor_heal', 'bodyguard_guard', 'witch_heal', 'witch_kill', 'sorceress_inspect', 'serial_kill', 'alpha_turn', 'white_kill'];

let t: TestDb;
beforeAll(async () => { t = await createTestDb(); }, 60_000);
afterAll(() => t.db.close());

const pick = <T,>(list: T[]) => list[Math.floor(Math.random() * list.length)];
const chance = (p: number) => Math.random() < p;

interface State { room: Room; players: Player[]; actions: NightAction[]; votes: Vote[] }

async function readState(roomId: string): Promise<State> {
  const [room] = await t.select<Room>('SELECT * FROM rooms WHERE id = $1', [roomId]);
  const of = <T,>(table: string) => t.select<T>(`SELECT * FROM ${table} WHERE room_id = $1`, [roomId]);
  return { room, players: await of('players'), actions: await of('night_actions'), votes: await of('votes') };
}

function checkRules({ room, players, votes }: State, before: State) {
  const alive = players.filter(p => p.is_alive);
  const evil = alive.filter(p => p.team === 'evil').length;
  const killers = alive.filter(p => p.role === 'SerialKiller').length;
  const whiteWolves = alive.filter(p => p.role === 'WhiteWolf').length;

  expect(players.filter(p => p.is_host)).toHaveLength(1);
  expect(players).toHaveLength(before.players.length);
  for (const player of players) {
    const old = before.players.find(p => p.id === player.id)!;
    expect(player.is_alive && !old.is_alive, 'the dead stay dead').toBe(false);
    if (player.turned_from !== old.turned_from) {
      expect([player.turned_from, player.role, player.team], 'an Alpha Wolf makes Werewolves').toEqual([old.role, 'Werewolf', 'evil']);
      expect(before.room.status).toBe('night');
    } else expect(player.role, 'roles never change otherwise').toBe(old.role);
    const lover = players.find(p => p.id === player.lover_id);
    if (lover) {
      expect(lover.lover_id, 'love is mutual').toBe(player.id);
      if (room.winner !== 'jester') expect(lover.is_alive, 'lovers live and die together').toBe(player.is_alive);
    }
    if (player.in_jail && before.room.status === 'night' && !player.is_alive && old.is_alive) {
      expect(player.death_reason, 'nobody can kill a prisoner').toBe('heartbreak');
    }
    expect(player.death_reason === null, 'only the dead have a cause of death').toBe(player.is_alive);
  }
  expect(room.winner !== null, 'a game has a winner exactly when it is over').toBe(room.status === 'ended');
  expect(room.round).toBeGreaterThanOrEqual(before.room.round);
  const { runoff } = room.settings;
  if (runoff) {
    expect(room.status, 'a second vote ends with the vote').toBe('voting');
    expect(votes.every(v => v.round !== room.round || v.target_id === null || runoff.includes(v.target_id))).toBe(true);
  }
  const { court, speakers } = room.settings;
  if (speakers) {
    expect(room.status, 'the turns end with the day').toBe('day');
    expect(speakers.length).toBeGreaterThan(0);
    expect(players.find(p => p.id === speakers[0]), 'the speaker is a living person').toMatchObject({ is_alive: true, is_bot: false });
  }
  if (court) {
    expect(room.status, 'the court closes with the vote').toBe('voting');
    expect(room.settings.condemned).toBeUndefined();
    const cast = votes.filter(v => v.round === room.round);
    if (court.stage === 'accusing') expect(cast.every(v => v.target_id !== v.voter_id && (v.target_id === null || v.target_id !== court.acquitted))).toBe(true);
    if (court.stage === 'defence') expect(cast).toHaveLength(0);
    if (court.stage === 'verdict') expect(cast.every(v => v.voter_id !== court.accused && (v.target_id === null || v.target_id === court.accused))).toBe(true);
    if (court.accused) expect(court.accused).not.toBe(court.acquitted);
  }
  expect(new Set(votes.map(v => `${v.round} ${v.voter_id}`)).size).toBe(votes.length);

  if (room.settings.mode === 'one_night') {
    expect(room.round).toBe(1);
    const wasHanged = players.some(p => p.death_reason === 'lynched');
    if (room.settings.middleCards && !players.some(p => p.team === 'evil') && alive.length > 0) {
      if (room.winner === 'good') expect(wasHanged).toBe(false);
      if (room.winner === 'draw') expect(wasHanged).toBe(true);
      expect(room.winner).not.toBe('evil');
    } else if (alive.length > 0) {
      expect(room.winner, 'someone wins unless all wolves lie in the middle').not.toBe('draw');
    }
  } else if (['night', 'day', 'voting'].includes(room.status)) {
    expect(evil + killers, 'the village has not won yet').toBeGreaterThan(0);
    if (killers && whiteWolves) expect(alive.length).toBeGreaterThan(1);
    else if (killers || whiteWolves) expect(alive.length - killers - whiteWolves, 'the last one standing has not won yet').toBeGreaterThan(killers + whiteWolves);
    else expect(alive.length - evil, 'the wolves have not won yet').toBeGreaterThan(evil);
  } else if (room.winner === 'good') {
    expect(evil + killers).toBe(0);
  } else if (room.winner === 'evil') {
    expect(evil).toBeGreaterThan(0);
    expect(killers + whiteWolves).toBe(0);
  } else if (room.winner === 'serial_killer' || room.winner === 'white_wolf') {
    const [winners, others] = room.winner === 'white_wolf' ? [whiteWolves, killers] : [killers, whiteWolves];
    expect(winners * 2).toBeGreaterThanOrEqual(alive.length);
    expect(others).toBe(0);
  }
  if (room.settings.mode !== 'one_night' && room.winner === 'draw' && alive.length > 0) {
    expect([alive.length, killers, whiteWolves], 'only two lovers who both want to be the last').toEqual([2, 1, 1]);
    expect(alive[0].lover_id).toBe(alive[1].id);
  }
  if (room.winner === 'jester') {
    expect(players.some(p => p.role === 'Jester' && p.death_reason === 'lynched')).toBe(true);
  }
}

/** Nobody may learn a secret from the data their browser gets. */
async function checkSecrets({ room, players }: State) {
  if (room.status === 'ended') return;
  for (const viewer of players.filter(p => !p.is_bot)) {
    const view = await t.rpc<PlayerView>(viewer.session_id, 'get_player_view', room.id);
    expect(view.middle_cards).toBeNull();
    const me = players.find(p => p.id === viewer.id)!;
    for (const seen of view.players) {
      const real = players.find(p => p.id === seen.id)!;
      if (seen.id !== me.id) expect([seen.lover_id, seen.turned_from, seen.in_jail]).toEqual([null, null, null]);
      if (seen.id === me.id || real.is_revealed) expect(seen.role).toBe(real.role);
      else if (seen.role) {
        expect(me.team, `${me.role} sees ${real.role}`).toBe('evil');
        expect(['Werewolf', 'ShadowWolf', 'AlphaWolf', 'DreamWolf', 'WhiteWolf']).toContain(real.role);
        expect(seen.role, 'the pack does not know its White Wolf').toBe(real.role === 'WhiteWolf' ? 'Werewolf' : real.role);
      }
    }
    expect(view.night_actions.every(a => a.actor_id === me.id)).toBe(true);
    if (room.settings.anonymousVoting && room.settings.court?.stage !== 'accusing') expect(view.votes.every(v => v.voter_id === me.id)).toBe(true);
  }
}

async function playGame() {
  await t.asAdmin('DELETE FROM rooms; DELETE FROM private.rate_limits');
  const settings = {
    mode: (chance(0.25) ? 'one_night' : 'classic') as GameMode,
    middleCards: chance(0.5),
    anonymousVoting: chance(0.3),
    revealRoleOnDeath: chance(0.7),
    villageEvents: chance(0.5),
    nightEvents: chance(0.5),
    calmFirstNight: chance(0.3),
    runoffVote: chance(0.5),
    lastWord: chance(0.5),
    trial: chance(0.5),
    speakingTurns: chance(0.5),
    botLevel: pick(['easy', 'normal', 'hard'] as const)
  };
  const size = PEOPLE + Math.floor(Math.random() * 6);
  const { room } = await t.rpc<{ room: Room }>(userId(1), 'create_room', 'P1', '🐺', JSON.stringify(surpriseDeck(size + middleCount(settings), settings.mode)), JSON.stringify(settings));
  for (let n = 2; n <= PEOPLE; n++) await t.rpc(userId(n), 'join_room', room.code, `P${n}`, '🦇');
  if (size > PEOPLE) await t.rpc(userId(1), 'add_bots', room.id, size - PEOPLE);
  await t.rpc(userId(1), 'start_game', room.id);

  let state = await readState(room.id);
  const history = [JSON.stringify(settings), ...state.players.map(p => `${p.id} ${p.role}${p.is_bot ? ' (bot)' : ''}`)];
  try {
    // Random players often do not vote, and each turn to speak is a move of its own
    for (let step = 0; step < 2000 && state.room.status !== 'ended'; step++) {
      const { status } = state.room;
      const someone = userId(1 + Math.floor(Math.random() * PEOPLE));
      const target = chance(0.1) ? null : pick(state.players).id;
      // Mostly what fits the phase, sometimes anything at all
      const move = chance(0.1) ? pick(['act', 'love', 'vote', 'mayor', 'jail', 'shoot', 'word', 'guess', 'turn', 'advance', 'resolve', 'expire'])
        : { night: pick(['act', 'act', 'act', 'love', 'guess', 'resolve', 'expire']), day: pick(['mayor', 'jail', 'jail', 'guess', 'turn', 'expire', 'advance']), voting: pick(state.room.settings.condemned ? ['word', 'vote', 'resolve', 'expire'] : ['vote', 'vote', 'vote', 'resolve', 'expire']),
          hunter_shot: pick(['shoot', 'expire']) }[status as string] ?? 'advance';
      const [user, name, ...args] = {
        act: [someone, 'submit_night_action', room.id, pick(ACTIONS), target],
        vote: [someone, 'submit_vote', room.id, target],
        love: [someone, 'link_lovers', room.id, target, pick(state.players).id],
        mayor: [someone, 'reveal_mayor', room.id],
        jail: [someone, 'jail_player', room.id, target],
        guess: [someone, 'guess_as_ghost', room.id, pick(['ghost_victim', 'ghost_suspect']), target],
        shoot: [someone, 'resolve_hunter_shot', room.id, target],
        turn: [someone, 'end_turn', room.id, state.room.settings.speakers?.[0] ?? target],
        word: [someone, 'say_last_word', room.id, 'You will regret this.'],
        advance: [chance(0.9) ? userId(1) : someone, 'advance_phase', room.id, status],
        resolve: [chance(0.9) ? userId(1) : someone, status === 'voting' ? 'resolve_voting' : 'resolve_night', room.id],
        expire: [someone, 'expire_phase', room.id]
      }[move] as [string, string, ...unknown[]];

      await t.asAdmin(`DELETE FROM private.rate_limits;
        ${move === 'expire' ? `UPDATE rooms SET phase_end_time = clock_timestamp() - interval '1 second'` : ''}`);
      try {
        await t.rpc(user, name, ...args);
        history.push(`${state.room.round} ${status}: ${user.slice(-2)} ${name} ${args.slice(1).join(' ')}`);
      } catch (err) {
        // P0001 is our own RAISE EXCEPTION: a move that is not allowed. Anything else is a bug.
        expect((err as { code?: string }).code, `${name}: ${(err as Error).message}`).toBe('P0001');
      }
      const before = state;
      state = await readState(room.id);
      checkRules(state, before);
      if (state.room.status !== before.room.status) await checkSecrets(state);
    }
    expect(state.room.status, 'the game ends').toBe('ended');
    const people = state.players.filter(p => !p.is_bot);
    const scores = await t.select<{ session_id: string; games: number; wins: number }>(
      'SELECT session_id, games, wins FROM private.room_scores WHERE room_id = $1', [room.id]);
    expect(Object.fromEntries(scores.map(s => [s.session_id, [s.games, s.wins]])), 'the score agrees with the end page')
      .toEqual(Object.fromEntries(people.map(p => [p.session_id, [1, Number(isWinner(p, state.room.winner))]])));
  } catch (err) {
    throw new Error(`${(err as Error).message}\n\nThe game:\n${history.join('\n')}`, { cause: err });
  }
}

describe('random games', () => {
  it('keep every rule and every secret', async () => {
    for (let game = 0; game < GAMES; game++) await playGame();
  }, 600_000);
});
