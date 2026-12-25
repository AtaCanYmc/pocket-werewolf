import { describe, expect, it } from 'vitest';
import { GameLog, NightAction, NightActionType, Player } from '@/types/game';
import { findHighlight } from '@/utils/highlight';

const player = (id: string, extra: Partial<Player> = {}) =>
  ({ id, name: id, role: 'Villager', team: 'good', is_alive: true, death_reason: null, death_round: null, ...extra }) as Player;
const died = (death_reason: Player['death_reason'], death_round = 1) => ({ is_alive: false, death_reason, death_round });
const act = (action_type: NightActionType, actor_id: string, target_id: string | null, round = 1) =>
  ({ id: `${action_type}${actor_id}${round}`, action_type, actor_id, target_id, round }) as NightAction;

const wolf = player('Wolf', { role: 'Werewolf', team: 'evil' });
const wolf2 = player('Wolf2', { role: 'Werewolf', team: 'evil' });
const attack = act('werewolf_kill', 'Wolf', 'Ada');

describe('findHighlight', () => {
  it('finds nothing in a game without feats', () => {
    expect(findHighlight([wolf, player('Ada', died('night_kill'))], [attack, act('seer_inspect', 'Wolf', null)])).toBeNull();
  });

  it('prefers the Bodyguard who died for someone to everything else', () => {
    const players = [wolf, player('Ada'), player('Guard', died('night_kill')), player('Seer')];
    const actions = [act('seer_inspect', 'Seer', 'Wolf'), attack, act('bodyguard_guard', 'Guard', 'Ada')];
    expect(findHighlight(players, actions)).toEqual({ key: 'bodyguard', actor: 'Guard', actorId: 'Guard', target: 'Ada', round: 1 });
  });

  it('credits the Hunter only with an evil player, and only if there is one Hunter', () => {
    const hunter = player('Hunter', { role: 'Hunter', ...died('lynched', 2) });
    const shot = player('Wolf', { team: 'evil', ...died('hunter_shot', 2) });
    expect(findHighlight([hunter, shot], [])).toEqual({ key: 'hunter', actor: 'Hunter', actorId: 'Hunter', target: 'Wolf', round: 2 });
    expect(findHighlight([hunter, player('Ada', died('hunter_shot'))], [])).toBeNull();
    expect(findHighlight([hunter, shot, player('Second', { role: 'Hunter' })], [])).toBeNull();
  });

  it('praises the Witch for poisoning an evil player, not a villager', () => {
    const poison = [act('witch_kill', 'Witch', 'Wolf')];
    expect(findHighlight([player('Witch'), player('Wolf', { team: 'evil', ...died('witch_poison') })], poison)?.key).toBe('witch');
    expect(findHighlight([player('Witch'), player('Wolf', died('witch_poison'))], poison)).toBeNull();
  });

  it('credits the Doctor only when nobody else can have saved the prey', () => {
    const players = [wolf, wolf2, player('Ada'), player('Doc'), player('Witch')];
    const heal = act('doctor_heal', 'Doc', 'Ada');
    expect(findHighlight(players, [attack, heal])).toEqual({ key: 'doctor', actor: 'Doc', actorId: 'Doc', target: 'Ada', round: 1 });
    expect(findHighlight(players, [heal])).toBeNull();
    // Nobody can be killed in a holy night, so nobody was saved
    expect(findHighlight(players, [attack, heal], [{ round: 1, event: { key: 'nightTruce' } } as GameLog])).toBeNull();
    expect(findHighlight(players, [attack, heal, act('witch_heal', 'Witch', 'Ada')])).toBeNull();
    expect(findHighlight(players, [attack, heal, act('werewolf_kill', 'Wolf2', 'Doc')])).toBeNull();
    // In jail nobody could have killed Ada anyway
    const jailed = { ...act('jail', 'Witch', 'Ada', 1), result: { jailed: true } };
    expect(findHighlight(players, [{ ...attack, round: 2 }, { ...heal, round: 2 }, jailed])).toBeNull();
    expect(findHighlight(players, [attack, heal, act('doctor_heal', 'Witch', 'Ada')])).toBeNull();
    expect(findHighlight(players, [attack, heal, act('doctor_heal', 'Witch', 'Doc')])?.actor).toBe('Doc');
  });

  it('falls back to the Seer who found an evil player', () => {
    const actions = [act('seer_inspect', 'Seer', 'Ada'), { ...act('seer_inspect', 'Seer', 'Wolf', 2), result: { isEvil: true } }];
    expect(findHighlight([wolf, player('Ada'), player('Seer')], actions)).toEqual({ key: 'seer', actor: 'Seer', actorId: 'Seer', target: 'Wolf', round: 2 });
  });
});
