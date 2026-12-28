import { afterEach, describe, expect, it } from 'vitest';
import type { GameLog, NightAction, Player, Room } from '@/types/game';
import { deadAtDawn, describeLog, isWolfVictory, outcomeKey, soloWinner, winnerKey, winningSurvivors } from '@/utils/gameEvents';
import { foresawVictim, rightGuesses } from '@/utils/ghostGuesses';
import { isWinner } from '@/utils/isWinner';
import { isSameDeck, sizeOf } from '@/utils/savedDecks';
import { forgetTvLink, isTvLink, tvCodeFromUrl, tvUrl } from '@/utils/tvLink';
import { isKnownMayor, votersOf, voteWeight } from '@/utils/votes';

const makePlayer = (overrides: Partial<Player> = {}): Player => ({
  id: 'p1',
  room_id: 'r1',
  session_id: 's1',
  name: 'Ada',
  avatar: '🐺',
  is_host: false,
  is_ready: true,
  is_alive: true,
  is_revealed: false,
  role: 'Villager',
  team: 'good',
  death_reason: null,
  death_round: null,
  witch_used_save: false,
  witch_used_kill: false,
  joined_at: '2026-01-01T00:00:00Z',
  ...overrides
});

const makeRoom = (overrides: Partial<Room> = {}): Room => ({
  id: 'r1',
  code: 'WOLF',
  host_session_id: 's1',
  status: 'day',
  round: 1,
  phase_timer_seconds: 60,
  phase_end_time: null,
  is_timer_paused: false,
  timer_remaining_ms: 0,
  deck: [],
  settings: {},
  winner: null,
  created_at: '2026-01-01T00:00:00Z',
  updated_at: '2026-01-01T00:00:00Z',
  ...overrides
});

describe('isWinner (parity with private.count_game)', () => {
  it('handles Jester, SerialKiller, WhiteWolf, Survivor, and team wins', () => {
    expect(isWinner({ role: 'Jester', is_alive: false, death_reason: 'lynched' }, 'jester')).toBe(true);
    expect(isWinner({ role: 'Jester', is_alive: false, death_reason: 'night_kill' }, 'jester')).toBe(false);

    expect(isWinner({ role: 'SerialKiller', is_alive: true, death_reason: null }, 'serial_killer')).toBe(true);
    expect(isWinner({ role: 'SerialKiller', is_alive: false, death_reason: 'lynched' }, 'serial_killer')).toBe(false);

    // WhiteWolf only wins alone, never with the wolf pack
    expect(isWinner({ role: 'WhiteWolf', is_alive: true, death_reason: null }, 'white_wolf')).toBe(true);
    expect(isWinner({ role: 'WhiteWolf', is_alive: true, death_reason: null }, 'evil')).toBe(false);

    // Survivor shares good/evil wins only while alive, not solo wins
    expect(isWinner({ role: 'Survivor', is_alive: true, death_reason: null }, 'good')).toBe(true);
    expect(isWinner({ role: 'Survivor', is_alive: true, death_reason: null }, 'evil')).toBe(true);
    expect(isWinner({ role: 'Survivor', is_alive: false, death_reason: 'night_kill' }, 'good')).toBe(false);
    expect(isWinner({ role: 'Survivor', is_alive: true, death_reason: null }, 'jester')).toBe(false);

    expect(isWinner({ role: 'Seer', is_alive: false, death_reason: 'night_kill' }, 'good')).toBe(true);
    expect(isWinner({ role: 'Werewolf', is_alive: true, death_reason: null }, 'evil')).toBe(true);
    expect(isWinner({ role: null, is_alive: true, death_reason: null }, 'good')).toBe(false);
    expect(isWinner({ role: 'Villager', is_alive: true, death_reason: null }, null)).toBe(false);
  });
});

describe('votes (Mayor weight and court verdict exclusion)', () => {
  it('doubles revealed Mayor vote weight and excludes the accused during court verdict', () => {
    const mayorHidden = makePlayer({ id: 'm1', role: 'Mayor', is_revealed: false });
    const mayorShown = makePlayer({ id: 'm2', role: 'Mayor', is_revealed: true });
    const accused = makePlayer({ id: 'a1', name: 'Bora', is_alive: true });
    const dead = makePlayer({ id: 'd1', is_alive: false });
    const players = [mayorHidden, mayorShown, accused, dead];

    expect(isKnownMayor(mayorHidden)).toBe(false);
    expect(isKnownMayor(mayorShown)).toBe(true);
    expect(voteWeight('m1', players)).toBe(1);
    expect(voteWeight('m2', players)).toBe(2);
    expect(voteWeight('missing', players)).toBe(1);

    const verdictRoom = makeRoom({ settings: { court: { stage: 'verdict', accused: 'a1' } } });
    expect(votersOf(verdictRoom, players).map(p => p.id)).toEqual(['m1', 'm2']);

    const normalRoom = makeRoom();
    expect(votersOf(normalRoom, players).map(p => p.id)).toEqual(['m1', 'm2', 'a1']);
  });
});

describe('savedDecks (sizeOf and symmetric isSameDeck)', () => {
  it('compares decks symmetrically regardless of order or zero-count entries', () => {
    const a = [{ role: 'Werewolf' as const, count: 2 }, { role: 'Villager' as const, count: 4 }];
    const b = [{ role: 'Villager' as const, count: 4 }, { role: 'Werewolf' as const, count: 2 }];
    const withZero = [...a, { role: 'Seer' as const, count: 0 }];

    expect(sizeOf(a)).toBe(6);
    expect(isSameDeck(a, b)).toBe(true);
    expect(isSameDeck(b, a)).toBe(true);
    expect(isSameDeck(a, withZero)).toBe(false);
    expect(isSameDeck(withZero, a)).toBe(false);
  });
});

describe('tvLink', () => {
  afterEach(() => {
    window.history.replaceState({}, '', '/');
  });

  it('parses bare ?tv, paired ?tv=CODE, and strips ?tv cleanly', () => {
    expect(tvUrl()).toMatch(/\/\?tv$/);
    expect(tvUrl('AB12')).toMatch(/\/\?tv=AB12$/);

    window.history.replaceState({}, '', '/?tv');
    expect(isTvLink()).toBe(true);
    expect(tvCodeFromUrl()).toBeNull();

    window.history.replaceState({}, '', '/?tv=%20ab12%20&other=1');
    expect(isTvLink()).toBe(false);
    expect(tvCodeFromUrl()).toBe('AB12');

    forgetTvLink();
    expect(window.location.search).toBe('?other=1');
  });
});

describe('ghostGuesses', () => {
  it('credits night-kill victim foresight and good-ghost suspect hits while excluding turned players and evil ghosts', () => {
    const goodGhost = makePlayer({ id: 'g1', team: 'good', is_alive: false });
    const evilGhost = makePlayer({ id: 'g2', team: 'evil', is_alive: false });
    const victim = makePlayer({ id: 'v1', is_alive: false, death_reason: 'night_kill', death_round: 2 });
    const wolf = makePlayer({ id: 'w1', role: 'Werewolf', team: 'evil' });
    const turned = makePlayer({ id: 'w2', role: 'Werewolf', team: 'evil', turned_from: 'Villager' });
    const players = [goodGhost, evilGhost, victim, wolf, turned];

    const actions: NightAction[] = [
      { id: '1', room_id: 'r1', round: 2, actor_id: 'g1', action_type: 'ghost_victim', target_id: 'v1', result: null, created_at: '' },
      { id: '2', room_id: 'r1', round: 2, actor_id: 'g1', action_type: 'ghost_suspect', target_id: 'w1', result: null, created_at: '' },
      { id: '3', room_id: 'r1', round: 2, actor_id: 'g1', action_type: 'ghost_suspect', target_id: 'w2', result: null, created_at: '' },
      { id: '4', room_id: 'r1', round: 2, actor_id: 'g2', action_type: 'ghost_suspect', target_id: 'w1', result: null, created_at: '' }
    ];

    expect(foresawVictim(actions[0], players)).toBe(true);
    expect(rightGuesses(goodGhost, actions, players)).toBe(2); // victim + original wolf (not turned)
    expect(rightGuesses(evilGhost, actions, players)).toBe(0); // evil ghost gets no suspect credit
  });
});

describe('gameEvents', () => {
  it('describes known events, falls back on unknown keys, and computes victory metadata', () => {
    const t = (key: string, rep?: Record<string, string | number>) =>
      key === 'events.known' ? `${rep?.player}${rep?.role}` : key === 'roles.Seer.name' ? 'Seer' : key;

    const knownLog: GameLog = {
      id: 'l1', room_id: 'r1', round: 1, message: 'fallback', type: 'info',
      sender_id: null, sender_name: null, sender_avatar: null, target_role: null, created_at: '',
      event: { key: 'known', player: 'Ada', role: 'Seer' }
    };
    const unknownLog: GameLog = { ...knownLog, event: { key: 'futureEvent' } };
    expect(describeLog(knownLog, t)).toBe('Ada (Seer)');
    expect(describeLog(unknownLog, t)).toBe('fallback');

    const deadNight = makePlayer({ id: 'd1', is_alive: false, death_round: 2, death_reason: 'night_kill' });
    const deadLynch = makePlayer({ id: 'd2', is_alive: false, death_round: 2, death_reason: 'lynched' });
    expect(deadAtDawn(makeRoom({ round: 2 }), [deadNight, deadLynch]).map(p => p.id)).toEqual(['d1']);

    const oneNightNoWolf = makeRoom({ winner: 'good', settings: { mode: 'one_night', middleCards: true } });
    expect(outcomeKey(oneNightNoWolf, [makePlayer({ team: 'good' })])).toBe('villagersWonNoWolf');
    expect(winnerKey(makeRoom({ winner: 'white_wolf' }))).toBe('whiteWolfWon');
    expect(isWolfVictory(makeRoom({ winner: 'white_wolf' }))).toBe(true);
    expect(isWolfVictory(makeRoom({ winner: 'jester' }))).toBe(false);

    const jester = makePlayer({ name: 'Joko', role: 'Jester', is_alive: false, death_reason: 'lynched' });
    const surv = makePlayer({ name: 'Sera', role: 'Survivor', is_alive: true });
    expect(soloWinner(makeRoom({ winner: 'jester' }), [jester, surv])).toBe('Joko');
    expect(winningSurvivors(makeRoom({ winner: 'evil' }), [jester, surv])).toBe('Sera');
  });
});
