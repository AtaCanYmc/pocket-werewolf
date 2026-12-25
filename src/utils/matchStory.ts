import { GameLog, NightAction, NightActionType, Player, Vote } from '@/types/game';
import { describeLog, Translate } from '@/utils/gameEvents';
import type { SignName } from '@/woodcut/Sign';

/** The rules that pick_event() in the database can choose, and what the snow showed. */
const NIGHT_EVENTS = ['nightTruce', 'nightBloodMoon', 'nightSnow'];
const DAY_EVENTS = ['snowTracks', 'dayMajority', 'dayNoPass', 'dayLot'];

export interface StoryLine {
  key: string;
  text: string;
  /** For something a player did. The rest was announced to everyone. */
  sign?: SignName;
  targetId?: string | null;
}

export interface StoryStep {
  part: 'night' | 'dawn' | 'vote' | 'verdict';
  round: number;
  lines: StoryLine[];
  /** Who died in this step */
  dead: string[];
  /** Whom an Alpha Wolf made a Werewolf in this step */
  turned: string[];
}

type Deed = NightAction & { action_type: NightActionType };
/** The guesses of the dead changed nothing */
const isDeed = (action: NightAction): action is Deed =>
  action.action_type !== 'ghost_victim' && action.action_type !== 'ghost_suspect';

interface FinishedGame {
  players: Player[];
  nightActions: NightAction[];
  /** None when the room votes in secret, as each player then sees only their own */
  votes: Vote[];
  logs: GameLog[];
}

/** A finished game in the order it happened, with the secret night actions. Leaves out steps in which nothing happened. */
export function tellStory({ players, nightActions, votes, logs }: FinishedGame, t: Translate): StoryStep[] {
  const nameOf = (id: string) => players.find(p => p.id === id)?.name ?? '?';
  const deeds = nightActions
    .filter(isDeed)
    .filter(action => action.target_id && (action.action_type !== 'jail' || action.result?.jailed)) // Without passes
    // Chosen by day for the night after it
    .map(action => action.action_type === 'jail' ? { ...action, round: action.round + 1 } : action);
  const outcomes = logs.filter(log => log.type === 'night_result' || log.type === 'lynch');
  const rounds = [...new Set([...outcomes, ...deeds, ...votes].map(entry => entry.round))].sort((a, b) => a - b);

  const announce = (matches: (log: GameLog) => boolean): StoryLine[] =>
    logs.filter(matches).map(log => ({ key: log.id, text: describeLog(log, t) }));

  /** One line per action and target, so a pack that agreed shares a line. */
  const describeNight = (round: number): StoryLine[] => {
    const groups = new Map<string, Deed[]>();
    for (const action of deeds) {
      if (action.round !== round) continue;
      const key = `${action.action_type}:${action.target_id}`;
      groups.set(key, [...(groups.get(key) ?? []), action]);
    }
    return [...groups.entries()].map(([key, actions]) => {
      const { action_type, target_id } = actions[0];
      const actor = actions.map(a => nameOf(a.actor_id)).join(', ');
      return { key, sign: action_type, targetId: target_id, text: t(`summary.${action_type}`, { actor, target: nameOf(target_id ?? '') }) };
    });
  };

  /** One line per suspect, the one with the most voters first; passes come last. */
  const describeVotes = (round: number): StoryLine[] => {
    const voters = new Map<string | null, string[]>();
    for (const vote of votes) {
      if (vote.round !== round) continue;
      voters.set(vote.target_id, [...(voters.get(vote.target_id) ?? []), nameOf(vote.voter_id)]);
    }
    return [...voters.entries()]
      .sort(([a, one], [b, two]) => Number(a === null) - Number(b === null) || two.length - one.length)
      .map(([target, names]) => target === null
        ? { key: 'pass', sign: 'pass', text: t('summary.passes', { voters: names.join(', ') }) }
        : { key: target, sign: 'vote', targetId: target, text: t('summary.votes', { voters: names.join(', '), target: nameOf(target) }) });
  };

  /** A Hunter and a broken heart can kill at dawn and after the vote. The log knows which it was. */
  const diedAtDawn = (player: Player) => {
    if (player.death_reason === 'lynched') return false;
    if (player.death_reason !== 'hunter_shot' && player.death_reason !== 'heartbreak') return true;
    const key = player.death_reason === 'hunter_shot' ? 'hunterShot' : 'heartbreak';
    return logs.some(log => log.type === 'night_result' && log.round === player.death_round
      && log.event?.key === key && log.event.playerId === player.id);
  };

  return rounds.flatMap((round): StoryStep[] => {
    const deaths = players.filter(p => !p.is_alive && p.death_round === round);
    const has = (keys: string[]) => (log: GameLog) => log.round === round && keys.includes(log.event?.key ?? '');
    const resultOf = (type: GameLog['type']) => (log: GameLog) => log.round === round && log.type === type;
    const steps: StoryStep[] = [
      { part: 'night', round, dead: [], turned: deeds.filter(a => a.round === round && a.result?.turned).map(a => a.target_id!), lines: [...announce(has(NIGHT_EVENTS)), ...describeNight(round)] },
      { part: 'dawn', round, dead: deaths.filter(diedAtDawn).map(p => p.id), turned: [], lines: announce(resultOf('night_result')) },
      { part: 'vote', round, dead: [], turned: [], lines: [...announce(has(DAY_EVENTS)), ...describeVotes(round)] },
      { part: 'verdict', round, dead: deaths.filter(p => !diedAtDawn(p)).map(p => p.id), turned: [], lines: announce(resultOf('lynch')) }
    ];
    return steps.filter(step => step.lines.length > 0 || step.dead.length > 0);
  });
}
