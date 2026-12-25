// @vitest-environment node
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { ROLES } from '@/config/roles';
import { NightAction, Player, PlayerView, Room, RoleId, Vote } from '@/types/game';
import { createTestDb, TestDb, userId } from './testDb';

let t: TestDb;
let room: Room;

beforeAll(async () => {
  t = await createTestDb();
}, 60_000);
beforeEach(() => t.asAdmin('DELETE FROM rooms; DELETE FROM private.rate_limits'));
afterAll(() => t.db.close());

const HOST = userId(1);
const GUEST = userId(2);
const as = <T = unknown>(user: string, name: string, ...args: unknown[]) => t.rpc<T>(user, name, room.id, ...args);
const view = (user = HOST) => as<PlayerView>(user, 'get_player_view');
const players = () => t.select<Player>('SELECT * FROM players WHERE room_id = $1 ORDER BY is_bot, is_host DESC, joined_at, id', [room.id]);
const actions = () => t.select<NightAction>('SELECT * FROM night_actions WHERE room_id = $1', [room.id]);
const votes = () => t.select<Vote>('SELECT * FROM votes WHERE room_id = $1', [room.id]);
const withRole = async (role: RoleId) => (await players()).filter((p) => p.role === role);
const status = async () => (await t.select<Room>('SELECT * FROM rooms WHERE id = $1', [room.id]))[0].status;

/** Opens a lobby with the given people; bots take the seats that are left. */
async function openLobby(roles: RoleId[], people = 1, settings: object = {}) {
  const deck = JSON.stringify(roles.map((role) => ({ role, count: 1 })));
  ({ room } = await t.rpc<{ room: Room }>(HOST, 'create_room', 'Host', '🐺', deck, JSON.stringify(settings)));
  if (people > 1) await t.rpc(GUEST, 'join_room', room.code, 'Guest', '🦇');
  if (roles.length > people) await as(HOST, 'add_bots', roles.length - people);
}

/** Starts the first night with roles[n] in seat n: the people first, then the bots. */
async function startNight(roles: RoleId[], people = 1, settings: object = {}) {
  await openLobby(roles, people, settings);
  await as(HOST, 'start_game');
  for (const [seat, player] of (await players()).entries()) {
    await t.asAdmin(`UPDATE players SET role = '${roles[seat]}', team = '${ROLES[roles[seat]].team}' WHERE id = '${player.id}'`);
  }
  await as(HOST, 'advance_phase', 'role_reveal');
}
async function openVoting() {
  await as(HOST, 'resolve_night');
  await as(HOST, 'advance_phase', 'dawn');
  await as(HOST, 'advance_phase', 'day');
}

describe('adding bots', () => {
  it('fills seats with ready players that have different names', async () => {
    await openLobby(['Werewolf', 'Villager', 'Villager', 'Villager']);
    const bots = (await view()).players.filter((p) => p.is_bot);
    expect(bots).toHaveLength(3);
    expect(bots.every((b) => b.is_ready && !b.is_host)).toBe(true);
    expect(new Set(bots.map((b) => b.name)).size).toBe(3);

    await as(HOST, 'kick_player', bots[0].id);
    expect(await players()).toHaveLength(3);
  });

  it('stops when the names run out', async () => {
    await openLobby(['Werewolf']);
    await as(HOST, 'add_bots', 1000);
    expect(await players()).toHaveLength(16);
    await expect(as(HOST, 'add_bots', 1)).rejects.toThrow('There is no room for another bot.');
  });

  it('is for the host, in the lobby', async () => {
    await openLobby(['Werewolf', 'Villager', 'Villager'], 2);
    await expect(as(GUEST, 'add_bots', 1)).rejects.toThrow('Only the host can do this.');
    await as(HOST, 'start_game');
    await expect(as(HOST, 'add_bots', 1)).rejects.toThrow('This can only be changed in the lobby.');
  });

  it('never makes a bot the host, and closes the room with the last person', async () => {
    await openLobby(['Werewolf', 'Villager', 'Villager', 'Villager'], 2);
    // The bots were in the room before the guest
    await t.asAdmin(`UPDATE players SET joined_at = 'epoch' WHERE is_bot`);
    await as(HOST, 'leave_room');
    expect((await players()).filter((p) => p.is_host).map((p) => p.session_id)).toEqual([GUEST]);
    await as(GUEST, 'leave_room');
    expect(await t.select('SELECT 1 FROM players')).toEqual([]);
  });
});

describe('bots at night', () => {
  it('act at once, and the pack attacks one player outside the pack', async () => {
    await startNight(['Villager', 'Werewolf', 'Werewolf', 'Seer', 'Doctor', 'Sorceress', 'Villager']);
    const wolves = (await withRole('Werewolf')).map((p) => p.id);
    const kills = (await actions()).filter((a) => a.action_type === 'werewolf_kill');
    expect(kills).toHaveLength(2);
    expect(kills[0].target_id).toBe(kills[1].target_id);
    expect(wolves).not.toContain(kills[0].target_id);
    expect((await view()).night_progress).toEqual({ required: 4, completed: 4 });
  });

  it('leave the choice of the pack to a person in it', async () => {
    await startNight(['Werewolf', 'Werewolf', 'Villager', 'Villager', 'Villager']);
    expect(await actions()).toEqual([]);
    await expect(as(HOST, 'resolve_night')).rejects.toThrow('have not finished');
    const prey = (await withRole('Villager'))[0];
    await as(HOST, 'submit_night_action', 'werewolf_kill', prey.id);
    await as(HOST, 'resolve_night');
    expect((await players()).find((p) => p.id === prey.id)!.is_alive).toBe(false);
  });

  it('hunt themselves when the person in the pack leaves', async () => {
    await startNight(['Villager', 'Werewolf', 'Werewolf', 'Villager', 'Villager', 'Villager'], 2);
    expect(await actions()).toEqual([]);
    await as(GUEST, 'leave_room');
    // The bot in the empty seat hunts too, for the same prey
    const kills = await actions();
    expect(kills.map((a) => a.action_type)).toEqual(['werewolf_kill', 'werewolf_kill']);
    expect(kills[0].target_id).toBe(kills[1].target_id);
  });

  it('keep hunting when several Dream Wolves are awake', async () => {
    await startNight(['Villager', 'Werewolf', 'Werewolf', 'DreamWolf', 'DreamWolf', 'Villager', 'Villager']);
    await t.asAdmin(`UPDATE players SET is_alive = false WHERE id = '${(await withRole('Werewolf'))[0].id}'`);
    for (let i = 0; i < 20; i++) {
      await t.asAdmin(`DELETE FROM night_actions; DELETE FROM private.rate_limits; UPDATE rooms SET status = 'role_reveal'`);
      await as(HOST, 'advance_phase', 'role_reveal');
      expect(await actions()).toHaveLength(3);
    }
  });

  it('save themselves as the Witch', async () => {
    await startNight(['Werewolf', 'Witch', 'Villager', 'Villager', 'Villager']);
    const [witch] = await withRole('Witch');
    await as(HOST, 'submit_night_action', 'werewolf_kill', witch.id);
    await as(HOST, 'resolve_night');
    expect((await withRole('Witch'))[0]).toMatchObject({ is_alive: true, witch_used_save: true });
  });

  it('take the shot of the Hunter without stopping the game', async () => {
    await startNight(['Werewolf', 'Hunter', 'Villager', 'Villager', 'Villager', 'Villager']);
    await as(HOST, 'submit_night_action', 'werewolf_kill', (await withRole('Hunter'))[0].id);
    await as(HOST, 'resolve_night');
    expect(await status()).not.toBe('hunter_shot');
    expect((await players()).filter((p) => p.death_reason === 'hunter_shot')).toHaveLength(1);
  });
});

describe('bot votes', () => {
  it('come after the people have voted', async () => {
    await startNight(['Villager', 'Villager', 'Werewolf', 'Villager', 'Villager', 'Villager', 'Villager'], 2);
    await t.asAdmin(`UPDATE night_actions SET target_id = NULL`);
    await openVoting();
    await as(HOST, 'submit_vote', null);
    expect(await votes()).toHaveLength(1);
    await as(GUEST, 'submit_vote', null);
    expect(await votes()).toHaveLength(7);
    await as(HOST, 'resolve_voting');
    expect(await status()).not.toBe('voting');
  });

  it('do not wait for people who are dead or out of time', async () => {
    await startNight(['Villager', 'Werewolf', 'Villager', 'Villager', 'Villager', 'Villager'], 1, { votingDuration: 30 });
    await t.asAdmin(`UPDATE night_actions SET target_id = NULL`);
    await openVoting();
    expect(await votes()).toEqual([]);
    await t.asAdmin(`UPDATE rooms SET phase_end_time = clock_timestamp() - interval '1 second'`);
    await as(HOST, 'expire_phase');
    expect(await votes()).toHaveLength(5);

    await t.asAdmin(`UPDATE players SET is_alive = (session_id <> '${HOST}'); DELETE FROM votes;
      UPDATE rooms SET status = 'day'`);
    await as(HOST, 'advance_phase', 'day');
    expect(await votes()).toHaveLength(5);
  });

  it('go against a wolf the Seer found, and never against a known friend', async () => {
    await startNight(['Villager', 'Seer', 'Werewolf', 'Werewolf', 'KnowingMinion', 'Villager', 'Villager', 'Villager']);
    const [seer] = await withRole('Seer');
    const wolves = await withRole('Werewolf');
    const [minion] = await withRole('KnowingMinion');
    const evil = [...wolves, minion].map((p) => p.id);
    await t.asAdmin(`UPDATE night_actions SET target_id = NULL WHERE action_type = 'werewolf_kill';
      UPDATE night_actions SET target_id = '${wolves[0].id}', result = '{"isEvil": true}' WHERE action_type = 'seer_inspect'`);
    await openVoting();
    // Everyone starts from a lead against a wolf, which only the wolf's friends resist
    for (let i = 0; i < 10; i++) {
      await t.asAdmin(`DELETE FROM votes`);
      await as(HOST, 'submit_vote', wolves[0].id);
      const cast = await votes();
      expect(cast.find((v) => v.voter_id === seer.id)!.target_id).toBe(wolves[0].id);
      for (const v of cast.filter((c) => evil.includes(c.voter_id))) {
        expect(wolves.map((w) => w.id)).not.toContain(v.target_id);
      }
    }
  });
});

describe('suspicion', () => {
  /** A second night after a day on which the wolf in seat 1 was executed. */
  async function afterFirstVote(settings: object = {}) {
    await startNight(['Villager', 'Werewolf', 'Werewolf', 'Villager', 'Villager', 'Villager', 'Villager'], 1, settings);
    await t.asAdmin(`UPDATE night_actions SET target_id = NULL`);
    await openVoting();
    const [host, dead, wolf, accuser, misled] = await players();
    await t.asAdmin(`UPDATE rooms SET round = 2, status = 'voting';
      UPDATE players SET is_alive = false, is_revealed = ${settings !== HIDDEN} WHERE id = '${dead.id}';
      INSERT INTO votes (room_id, round, voter_id, target_id) VALUES
        ('${room.id}', 1, '${accuser.id}', '${dead.id}'), ('${room.id}', 1, '${dead.id}', '${misled.id}')`);
    return { host, wolf, accuser, misled };
  }
  const HIDDEN = { revealRoleOnDeath: false };
  const suspicionOf = async (player: Player) => Number((await t.select<{ s: string }>(
    'SELECT private.suspicion(p) AS s FROM players p WHERE id = $1', [player.id]))[0].s);

  it('trusts those who voted against a wolf, and those a wolf voted against', async () => {
    const { wolf, accuser, misled } = await afterFirstVote();
    expect(await suspicionOf(accuser)).toBe(-1);
    expect(await suspicionOf(misled)).toBe(-1);
    expect(await suspicionOf(wolf)).toBe(0);
  });

  it('uses nothing that the room cannot see', async () => {
    const { accuser, misled } = await afterFirstVote(HIDDEN);
    expect(await suspicionOf(accuser)).toBe(0);
    expect(await suspicionOf(misled)).toBe(0);
  });

  it('steers normal bots, but not easy ones or those in an anonymous vote', async () => {
    const { accuser, host } = await afterFirstVote();
    // Enough trust in everyone but the host to outweigh chance
    await t.asAdmin(`INSERT INTO votes (room_id, round, voter_id, target_id)
      SELECT p.room_id, -n, p.id, (SELECT id FROM players WHERE NOT is_alive) FROM players p, generate_series(1, 5) n
      WHERE p.is_alive AND p.id <> '${host.id}'`);
    const targets = async (settings: object) => {
      await t.asAdmin(`UPDATE rooms SET settings = '${JSON.stringify(settings)}'`);
      return new Set((await t.select<{ id: string }>(
        'SELECT private.bot_target(p) AS id FROM players p, generate_series(1, 40) WHERE p.id = $1', [accuser.id])).map((r) => r.id));
    };
    expect(await targets({})).toEqual(new Set([host.id]));
    expect((await targets({ botLevel: 'easy' })).size).toBeGreaterThan(1);
    expect((await targets({ anonymousVoting: true })).size).toBeGreaterThan(1);
  });
});

describe('hard bots and Seer claims', () => {
  /** One bot claims to be the Seer and accuses another, in the chat of round 1. */
  async function afterClaim() {
    await startNight(['Villager', 'Villager', 'Villager', 'Werewolf', 'Doctor', 'Villager']);
    const [host, claimant, accused, wolf, doctor] = await players();
    await t.asAdmin(`INSERT INTO game_logs (room_id, round, message, type, sender_id, event) VALUES
      ('${room.id}', 1, 'claim', 'chat', '${claimant.id}', '{"key": "botClaimsSeer", "accused": "${accused.id}"}')`);
    return { host, claimant, accused, wolf, doctor };
  }
  const opinion = async (bot: Player, of: Player, change: string) => {
    await t.asAdmin(change);
    return Number((await t.select<{ c: string }>(
      'SELECT private.claims_about(b, p) AS c FROM players b, players p WHERE b.id = $1 AND p.id = $2', [bot.id, of.id]))[0].c);
  };
  const by = (level: string, phase: string) =>
    `UPDATE rooms SET status = '${phase}', settings = settings || '{"botLevel": "${level}"}'`;

  it('doubts the accused by day, depending on what became of the claimant', async () => {
    const { claimant, accused, doctor } = await afterClaim();
    expect(await opinion(doctor, accused, by('normal', 'voting'))).toBe(0);
    expect(await opinion(doctor, accused, by('hard', 'voting'))).toBe(0.8);
    expect(await opinion(doctor, claimant, by('hard', 'voting'))).toBe(0);
    const died = (role: string) =>
      `UPDATE players SET is_alive = false, is_revealed = true, role = '${role}' WHERE id = '${claimant.id}'`;
    expect(await opinion(doctor, accused, died('Werewolf'))).toBe(-1);
    expect(await opinion(doctor, accused, died('Seer'))).toBe(3);
  });

  it('looks at the claimant at night, whom the pack hunts and the Doctor protects', async () => {
    const { claimant, accused, wolf, doctor } = await afterClaim();
    for (const bot of [wolf, doctor]) {
      expect(await opinion(bot, claimant, by('hard', 'night'))).toBe(1.5);
      expect(await opinion(bot, accused, by('hard', 'night'))).toBe(0);
    }
    await t.asAdmin(`DELETE FROM night_actions`);
    await as(HOST, 'resolve_night').catch(() => {}); // Any call lets the bots act
    await t.asAdmin(`SELECT private.play_bots('${room.id}')`);
    expect((await actions()).find((a) => a.action_type === 'doctor_heal')?.target_id).toBe(claimant.id);
  });
});

describe('quick phrases', () => {
  const opinion = async (bot: Player, of: Player) => Number((await t.select<{ c: string }>(
    'SELECT private.claims_about(b, p) AS c FROM players b, players p WHERE b.id = $1 AND p.id = $2', [bot.id, of.id]))[0].c);
  const set = (phase: string, level?: string) => t.asAdmin(
    `UPDATE rooms SET status = '${phase}', settings = settings - 'botLevel' || '${level ? `{"botLevel": "${level}"}` : '{}'}'`);

  /** The clock of PGlite counts whole milliseconds, too few to tell which came last. */
  const say = async (phrase: string, about: string) => {
    await as(HOST, 'say_phrase', phrase, about);
    await new Promise(resolve => setTimeout(resolve, 5));
  };

  it('sway the bots, except easy ones, by the last word of each speaker', async () => {
    await startNight(['Villager', 'Villager', 'Villager', 'Werewolf', 'Doctor', 'Villager']);
    const [host, bot, about] = await players();
    await set('day');
    await say('suspects', about.id);
    await say('suspects', about.id);
    expect(await opinion(bot, about)).toBe(0.3);
    await say('trusts', about.id);
    expect(await opinion(bot, about)).toBe(-0.3);
    await say('seerClears', about.id);
    expect(await opinion(bot, about)).toBe(-0.8);
    await say('botClaimsSeer', about.id);
    expect(await opinion(bot, about)).toBe(0.8);
    expect(await opinion(bot, host)).toBe(0);
    await set('night');
    expect(await opinion(bot, host)).toBe(1.5);
    await set('day', 'easy');
    expect(await opinion(bot, about)).toBe(0);
  });
});

describe('what bots know', () => {
  it.each([['asleep', false], ['awake', true]])('is no more than their own screen shows, with the Dream Wolves %s', async (_, awake) => {
    await startNight(['Villager', 'Seer', 'Werewolf', 'Werewolf', 'DreamWolf', 'DreamWolf', 'KnowingMinion', 'BlindMinion', 'Sorceress', 'Doctor', 'Witch', 'Hunter', 'Bodyguard', 'Mayor']);
    if (awake) await t.asAdmin(`UPDATE players SET is_alive = false WHERE id = '${(await withRole('Werewolf'))[0].id}'`);
    const all = await players();
    for (const bot of all.filter((p) => p.is_bot)) {
      const known = await t.select<{ player_id: string; is_friend: boolean }>(
        'SELECT k.* FROM players p, private.bot_knows(p) k WHERE p.id = $1', [bot.id]);
      // Look at the game as this bot, by signing in as its seat
      await t.asAdmin(`UPDATE players SET session_id = '${userId(9)}' WHERE id = '${bot.id}'`);
      const screen = await view(userId(9));
      await t.asAdmin(`UPDATE players SET session_id = 'bot' WHERE id = '${bot.id}'`);

      const shown = [
        ...screen.players.filter((p) => p.role && p.id !== bot.id).map((p) => p.id),
        ...screen.night_actions.filter((a) => a.action_type.endsWith('_inspect')).map((a) => a.target_id)
      ];
      expect(shown, bot.role!).toEqual(expect.arrayContaining(known.map((k) => k.player_id)));
      if (['BlindMinion', 'Doctor', 'Witch', 'Hunter', 'Bodyguard', 'Mayor', ...(awake ? [] : ['DreamWolf'])].includes(bot.role!)) expect(known).toEqual([]);
    }
  });
});

describe('a bot that takes over a seat', () => {
  const roles: RoleId[] = ['Villager', 'Seer', 'Werewolf', 'Villager', 'Villager', 'Villager'];
  const guest = async () => (await players()).find((p) => p.name === 'Guest')!;

  it('keeps the role and acts when the host replaces someone at night', async () => {
    await startNight(roles, 2);
    await expect(as(HOST, 'resolve_night')).rejects.toThrow('have not finished');
    const { id } = await guest();
    await expect(as(GUEST, 'kick_player', id)).rejects.toThrow('Only the host can do this.');
    await as(HOST, 'kick_player', id);
    expect(await guest()).toMatchObject({ id, role: 'Seer', is_bot: true, is_alive: true });
    expect((await view()).logs.map((l) => l.event?.key)).toContain('botTookOver');
    await expect(view(GUEST)).rejects.toThrow('You are not in this room.');
    await as(HOST, 'resolve_night');
    expect(await status()).toBe('dawn');

    // Once is enough, and neither the host nor a stranger can be replaced
    const [host] = await players();
    for (const target of [id, host.id, room.id]) await as(HOST, 'kick_player', target);
    expect((await view()).logs.filter((l) => l.event?.key === 'botTookOver')).toHaveLength(1);
    expect((await players()).filter((p) => !p.is_bot)).toHaveLength(1);
  });

  it('votes, and lets the other bots vote', async () => {
    await startNight(['Villager', 'Villager', 'Werewolf', 'Villager', 'Villager', 'Villager'], 2);
    await t.asAdmin(`UPDATE rooms SET status = 'voting'`);
    await as(HOST, 'submit_vote', null);
    expect(await votes()).toHaveLength(1);
    await as(GUEST, 'leave_room');
    expect(await votes()).toHaveLength(6);
  });

  it('keeps the potion a Witch used before leaving', async () => {
    await startNight(['Villager', 'Witch', 'Werewolf', 'Villager', 'Villager', 'Villager'], 2);
    await t.asAdmin(`DELETE FROM night_actions; UPDATE rooms SET round = 2`);
    const [target] = await withRole('Villager');
    await as(GUEST, 'submit_night_action', 'witch_kill', target.id);
    await as(GUEST, 'leave_room');
    for (let i = 0; i < 40; i++) await t.asAdmin('SELECT private.play_bot_witches(r) FROM rooms r');
    const potions = (await actions()).filter((a) => a.action_type.startsWith('witch'));
    expect(potions).toMatchObject([{ action_type: 'witch_kill', target_id: target.id }]);
  });

  it('takes the last shot of a Hunter who is gone', async () => {
    await startNight(['Villager', 'Hunter', 'Werewolf', 'Villager', 'Villager', 'Villager'], 2);
    const { id } = await guest();
    await t.asAdmin(`UPDATE players SET is_alive = false WHERE id = '${id}';
      UPDATE rooms SET status = 'hunter_shot',
        settings = settings || '{"pendingHunter": {"hunterId": "${id}", "returnTo": "dawn", "nextRound": 1}}'`);
    await as(HOST, 'kick_player', id);
    expect(await status()).not.toBe('hunter_shot');
    expect((await players()).filter((p) => p.death_reason === 'hunter_shot')).toHaveLength(1);
  });

  it('lets the remaining person run the game, and stays for a rematch', async () => {
    await startNight(roles, 2);
    await as(HOST, 'leave_room');
    expect(await guest()).toMatchObject({ is_host: true, is_bot: false });
    expect((await players()).filter((p) => p.is_bot)).toHaveLength(5);
    await t.asAdmin(`UPDATE rooms SET status = 'ended'`);
    await as(GUEST, 'start_game');
    expect(await status()).toBe('role_reveal');
  });
});

describe('a Mayor among bots', () => {
  it('comes forward on the second day as a bot, and the village then trusts them', async () => {
    await startNight(['Villager', 'Mayor', 'Bodyguard', 'Villager', 'Werewolf', 'Villager', 'Villager']);
    const [mayor] = await withRole('Mayor');
    const startDay = async (round: number) => {
      await t.asAdmin(`UPDATE rooms SET status = 'dawn', round = ${round}`);
      await as(HOST, 'advance_phase', 'dawn');
      return (await withRole('Mayor'))[0].is_revealed;
    };
    expect(await startDay(1)).toBe(false);
    expect(await startDay(2)).toBe(true);

    const knownTo = async (role: RoleId) => t.select(
      'SELECT k.* FROM players p, private.bot_knows(p) k WHERE p.id = $1', [(await withRole(role))[0].id]);
    expect(await knownTo('Bodyguard')).toEqual([{ player_id: mayor.id, is_friend: true }]);
    expect(await knownTo('Werewolf')).toEqual([]);
  });

  it('comes forward at once in a One Night game', async () => {
    await startNight(['Villager', 'Mayor', 'Werewolf', 'Villager', 'Villager'], 1, { mode: 'one_night' });
    await t.asAdmin(`UPDATE rooms SET status = 'dawn'`);
    await as(HOST, 'advance_phase', 'dawn');
    expect((await withRole('Mayor'))[0].is_revealed).toBe(true);
  });
});

describe('what bots say', () => {
  const lines = async () => (await view()).logs.filter((l) => l.type === 'chat');
  const toDay = async () => {
    await as(HOST, 'resolve_night');
    await as(HOST, 'advance_phase', 'dawn');
  };

  it('is at most three lines a day, only from living bots, and never against a friend', async () => {
    for (let game = 0; game < 8; game++) {
      await t.asAdmin('DELETE FROM rooms; DELETE FROM private.rate_limits');
      await startNight(['Villager', 'Werewolf', 'Werewolf', 'KnowingMinion', 'Villager', 'Villager', 'Villager', 'Villager', 'Villager', 'Villager']);
      await toDay();
      await t.asAdmin(`SELECT private.play_bots('${room.id}')`);
      const said = await lines();
      expect(said).toHaveLength(3);
      const small = said.map((l) => l.event?.key).filter((key) => key === 'botWatches' || key === 'botMourns');
      expect(new Set(small).size).toBe(small.length);
      const everyone = await players();
      const pack = everyone.filter((p) => ['Werewolf', 'KnowingMinion'].includes(p.role!)).map((p) => p.id);
      for (const { sender_id, event } of said) {
        expect(everyone.find((p) => p.id === sender_id)).toMatchObject({ is_bot: true, is_alive: true });
        if (event?.accused === undefined) continue;
        const accused = everyone.find((p) => p.id === event.accused)!;
        expect(accused).toMatchObject({ is_alive: true, name: event.player });
        // The wolves do not know the minion
        const friends = everyone.filter((p) => p.role === 'Werewolf').map((p) => p.id);
        if (pack.includes(sender_id!)) expect(friends).not.toContain(accused.id);
      }
    }
  });

  it('includes what a Seer found, who then votes for that player', async () => {
    await startNight(['Villager', 'Seer', 'Werewolf', 'Villager', 'Villager', 'Villager', 'Villager'], 1, { botLevel: 'easy' });
    const [, seer, wolf] = await players();
    // The Doctor's work, and a Seer who looked at the wolf
    await t.asAdmin(`UPDATE night_actions SET target_id = NULL WHERE action_type = 'werewolf_kill';
      UPDATE night_actions SET target_id = '${wolf.id}', result = '{"isEvil": true}' WHERE actor_id = '${seer.id}'`);
    await toDay();
    const claims = (await lines()).filter((l) => l.event?.key === 'botClaimsSeer');
    expect(claims).toHaveLength(1);
    expect(claims[0]).toMatchObject({ sender_id: seer.id, event: { accused: wolf.id, player: wolf.name } });
    await as(HOST, 'advance_phase', 'day');
    await as(HOST, 'submit_vote', null);
    expect((await votes()).find((v) => v.voter_id === seer.id)?.target_id).toBe(wolf.id);
  });
});

describe('a Jester bot', () => {
  it('votes for whoever looks least like a wolf, unlike the village', async () => {
    // Bots in seats 1 and 2; the Seer in seat 3 is trusted, seat 4 voted for the dead Seer in seat 5
    await startNight(['Werewolf', 'Jester', 'Villager', 'Villager', 'Villager', 'Seer', 'Villager']);
    const [, jester, villager, trusted, suspect, seer] = await players();
    await t.asAdmin(`UPDATE rooms SET status = 'voting', round = 9;
      UPDATE players SET is_alive = false, is_revealed = true, death_round = 8 WHERE id = '${seer.id}'`);
    for (let round = 1; round < 9; round++) {
      await t.asAdmin(`INSERT INTO votes (room_id, round, voter_id, target_id) VALUES
        ('${room.id}', ${round}, '${seer.id}', '${suspect.id}'), ('${room.id}', ${round}, '${suspect.id}', '${seer.id}')`);
    }
    const target = async (bot: Player) => (await t.select<{ id: string }>(
      'SELECT private.bot_target(p) AS id FROM players p WHERE id = $1', [bot.id]))[0].id;
    expect(await target(villager)).toBe(suspect.id);
    expect(await target(jester)).not.toBe(suspect.id);
    expect(trusted.is_alive).toBe(true);
  });
});

describe('a whole game', () => {
  it('ends although old suspicions make every vote a tie', async () => {
    await startNight(['Seer', 'Sorceress', 'Jester', 'Hunter', 'Werewolf']);
    const [seer, sorceress, jester, , wolf] = await players();
    await t.asAdmin(`UPDATE players SET is_alive = false, is_revealed = true, death_reason = 'lynched', death_round = 1
      WHERE id IN ('${seer.id}', '${wolf.id}'); UPDATE rooms SET round = 30`);
    // The dead Seer makes the Sorceress look worst and the Hunter best, so the Hunter
    // votes for the Sorceress, she for the Jester, and the Jester for the Hunter
    for (let round = 1; round < 30; round++) {
      await t.asAdmin(`INSERT INTO votes (room_id, round, voter_id, target_id)
        VALUES ('${room.id}', ${round}, '${seer.id}', '${round < 20 ? sorceress.id : jester.id}')`);
    }
    for (let step = 0; step < 120 && await status() !== 'ended'; step++) {
      await t.asAdmin(`DELETE FROM private.rate_limits;
        UPDATE rooms SET phase_end_time = clock_timestamp() - interval '1 second'`);
      const now = await status();
      if (now === 'dawn') await as(HOST, 'advance_phase', now);
      else await as(HOST, 'expire_phase');
    }
    expect(await status()).toBe('ended');
  }, 60_000);

  it('reaches a winner with one person, who only moves the phases on, and can be played again', async () => {
    await openLobby(['Villager', 'Werewolf', 'Werewolf', 'DreamWolf', 'Seer', 'Doctor', 'Witch', 'Hunter', 'Sorceress', 'Bodyguard', 'Mayor']);
    for (let game = 0; game < 8; game++) {
      await t.asAdmin('DELETE FROM private.rate_limits');
      await as(HOST, 'start_game');
      for (let step = 0; step < 80 && await status() !== 'ended'; step++) {
        const now = await status();
        // Time runs out for the person; the bots do the rest
        await t.asAdmin(`DELETE FROM private.rate_limits;
          UPDATE rooms SET phase_end_time = clock_timestamp() - interval '1 second'`);
        if (['role_reveal', 'dawn'].includes(now)) await as(HOST, 'advance_phase', now);
        else await as(HOST, 'expire_phase');
      }
      expect(await status()).toBe('ended');
    }
    await as(HOST, 'reset_to_lobby');
    expect((await players()).filter((p) => p.is_ready)).toHaveLength(10);
  }, 60_000);
});

describe('bots in love', () => {
  it('link two players as Cupid, and the host need not wait for them', async () => {
    await startNight(['Villager', 'Cupid', 'Werewolf', 'Villager', 'Villager', 'Villager', 'Villager']);
    const [cupid] = await withRole('Cupid');
    const linked = (await actions()).filter((a) => a.actor_id === cupid.id);
    expect(linked).toHaveLength(2);
    expect(new Set(linked.map((a) => a.target_id)).size).toBe(2);
    await as(HOST, 'resolve_night');
    expect((await players()).filter((p) => p.lover_id)).toHaveLength(2);
  });

  it('never turn against the one they love', async () => {
    await startNight(['Villager', 'Seer', 'Werewolf', 'Villager']);
    const [seer] = await withRole('Seer');
    const [wolf] = await withRole('Werewolf');
    await t.asAdmin(`DELETE FROM night_actions WHERE actor_id = '${seer.id}';
      INSERT INTO night_actions (room_id, round, actor_id, action_type, target_id, result)
      VALUES ('${room.id}', 1, '${seer.id}', 'seer_inspect', '${wolf.id}', '{"isEvil": true}')`);
    const target = async () => (await t.select<{ id: string }>(
      'SELECT private.bot_target(p) AS id FROM players p WHERE id = $1', [seer.id]))[0].id;
    expect(await target()).toBe(wolf.id);
    await t.asAdmin(`UPDATE players SET lover_id = '${wolf.id}' WHERE id = '${seer.id}'`);
    for (let n = 0; n < 10; n++) expect(await target()).not.toBe(wolf.id);
  });

  // The Seer knows that everyone else is innocent, but will not vote for the one they
  // love. A pass would then tie every vote, forever.
  it('do not pass forever as a Seer who found nothing about the Serial Killer', async () => {
    await startNight(['SerialKiller', 'Doctor', 'Villager', 'Seer'], 2);
    const [killer, doctor, villager, seer] = await players();
    for (const target of [killer, doctor, villager]) {
      await t.asAdmin(`INSERT INTO night_actions (room_id, round, actor_id, action_type, target_id, result)
        VALUES ('${room.id}', 0, '${seer.id}', 'seer_inspect', '${target.id}', '{"isEvil": false}')`);
    }
    await t.asAdmin(`UPDATE players SET is_alive = false WHERE id = '${villager.id}';
      UPDATE rooms SET status = 'voting'; SELECT private.cast_bot_votes(r) FROM rooms r`);
    expect([killer.id, doctor.id]).toContain((await votes()).find((v) => v.voter_id === seer.id)?.target_id);
  });

  it('end a game in which the Seer loves the last evil player', async () => {
    await startNight(['Seer', 'KnowingMinion', 'Villager', 'Werewolf'], 1, { nightDuration: 60, dayDuration: 60, votingDuration: 60 });
    const [seer, minion, villager, wolf] = await players();
    await t.asAdmin(`UPDATE players SET is_bot = true WHERE id = '${seer.id}';
      UPDATE players SET is_alive = false, death_reason = 'lynched', death_round = 1 WHERE id = '${wolf.id}';
      UPDATE players SET lover_id = '${minion.id}' WHERE id = '${seer.id}';
      UPDATE players SET lover_id = '${seer.id}' WHERE id = '${minion.id}';
      DELETE FROM night_actions;
      INSERT INTO night_actions (room_id, round, actor_id, action_type, target_id, result) VALUES
        ('${room.id}', 1, '${seer.id}', 'seer_inspect', '${villager.id}', '{"isEvil": false}'),
        ('${room.id}', 1, '${seer.id}', 'seer_inspect', '${minion.id}', '{"isEvil": true}');
      UPDATE rooms SET status = 'voting'`);
    for (let step = 0; step < 40 && await status() !== 'ended'; step++) {
      await t.asAdmin(`DELETE FROM private.rate_limits; UPDATE rooms SET phase_end_time = clock_timestamp() - interval '1 second'`);
      if (await status() === 'dawn') await as(HOST, 'advance_phase', 'dawn');
      else await as(HOST, 'expire_phase');
    }
    expect(await status()).toBe('ended');
  });
});
