import { FinishedGame, NightActionType } from '@/types/game';

type Person = Pick<FinishedGame['players'][number], 'id' | 'name' | 'role' | 'team' | 'death_reason' | 'death_round'>;
type Action = FinishedGame['night_actions'][number];

export interface Highlight {
  /** A key under `resultCard` in the translations */
  key: 'bodyguard' | 'hunter' | 'witch' | 'doctor' | 'seer';
  actor: string;
  actorId: string;
  target: string;
  round: number;
}

/** The most dramatic thing a villager did in a finished game, or null if there was none. */
export function findHighlight(players: Person[], nightActions: Action[], logs: FinishedGame['logs'] = []): Highlight | null {
  // Nobody was in danger in a holy night
  const quietRounds = logs.filter(l => l.event?.key === 'nightTruce').map(l => l.round);
  const byId = new Map(players.map(p => [p.id, p]));
  const acts = (type: NightActionType) => nightActions.filter(a => a.action_type === type && a.target_id);
  const first = (type: NightActionType, key: Highlight['key'], matches: (action: Action, target: Person) => boolean): Highlight | null => {
    for (const action of acts(type)) {
      const actor = byId.get(action.actor_id);
      const target = byId.get(action.target_id ?? '');
      if (actor && target && matches(action, target)) return { key, actor: actor.name, actorId: actor.id, target: target.name, round: action.round };
    }
    return null;
  };
  /** Whom the whole pack attacked that night; null if it was split, as the prey is then uncertain. */
  const preyOf = (round: number) => {
    const targets = new Set(acts('werewolf_kill').filter(a => a.round === round && !quietRounds.includes(round)).map(a => a.target_id));
    return targets.size === 1 ? [...targets][0] : null;
  };
  const diedThatNight = (player: Person | undefined, round: number) =>
    player?.death_reason === 'night_kill' && player.death_round === round;

  const hunterShot = (): Highlight | null => {
    const target = players.find(p => p.death_reason === 'hunter_shot' && p.team === 'evil');
    // With two Hunters it is not known who fired
    const hunters = players.filter(p => p.role === 'Hunter');
    return target && hunters.length === 1
      ? { key: 'hunter', actor: hunters[0].name, actorId: hunters[0].id, target: target.name, round: target.death_round ?? 1 }
      : null;
  };

  return first('bodyguard_guard', 'bodyguard', (a, target) =>
      preyOf(a.round) === target.id && diedThatNight(byId.get(a.actor_id), a.round))
    ?? hunterShot()
    ?? first('witch_kill', 'witch', (a, target) =>
      target.team === 'evil' && target.death_reason === 'witch_poison' && target.death_round === a.round)
    ?? first('doctor_heal', 'doctor', (a, target) =>
      preyOf(a.round) === target.id && target.death_round !== a.round
      // Otherwise someone else may have saved them
      && !acts('witch_heal').some(other => other.round === a.round)
      && !acts('doctor_heal').some(other => other.round === a.round && other.target_id === target.id && other.actor_id !== a.actor_id)
      && !acts('bodyguard_guard').some(other => other.round === a.round && other.target_id === target.id)
      && !acts('jail').some(other => other.round === a.round - 1 && other.target_id === target.id && other.result?.jailed))
    ?? first('seer_inspect', 'seer', action => action.result?.isEvil === true);
}
