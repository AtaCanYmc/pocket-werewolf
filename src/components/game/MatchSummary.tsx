import { ReactNode } from 'react';
import { useGame } from '@/context/GameContext';
import { useTranslation } from '@/context/LanguageContext';
import { GameLog, NightAction } from '@/types/game';
import { describeLog } from '@/utils/gameEvents';
import Sign, { SignName } from '@/woodcut/Sign';

/** The rules that pick_event() in the database can choose, and what the snow showed. */
const NIGHT_EVENTS = ['nightTruce', 'nightBloodMoon', 'nightSnow'];
const DAY_EVENTS = ['snowTracks', 'dayMajority', 'dayNoPass', 'dayLot'];

function Deed({ sign, children }: { sign: SignName; children: ReactNode }) {
  return (
    <li>
      <Sign name={sign} />
      <span>{children}</span>
    </li>
  );
}

/** What happened in each round of a finished game: the secret night actions and who voted for whom. */
export default function MatchSummary() {
  const { room, players, nightActions: allActions, votes: allVotes, logs } = useGame();
  const { t } = useTranslation();
  const nightActions = allActions.filter(action => action.target_id); // Without passes
  const nameOf = (id: string) => players.find(p => p.id === id)?.name ?? '?';

  /** One line per action and target, so a pack that agreed shares a line. */
  const describeNight = (round: number) => {
    const lines = new Map<string, { type: NightAction['action_type']; target: string; actors: string[] }>();
    for (const action of nightActions) {
      if (action.round !== round || !action.target_id) continue;
      const key = `${action.action_type}:${action.target_id}`;
      const line = lines.get(key) ?? { type: action.action_type, target: nameOf(action.target_id), actors: [] };
      line.actors.push(nameOf(action.actor_id));
      lines.set(key, line);
    }
    return [...lines.entries()].map(([key, { type, target, actors }]) => ({
      key,
      sign: type,
      text: t(`summary.${type}`, { actor: actors.join(', '), target })
    }));
  };

  // In a secret vote each player only sees their own votes
  const votes = room?.settings?.anonymousVoting ? [] : allVotes;
  /** One line per suspect, the one with the most voters first; passes come last. */
  const describeVotes = (round: number) => {
    const voters = new Map<string | null, string[]>();
    for (const vote of votes) {
      if (vote.round !== round) continue;
      voters.set(vote.target_id, [...(voters.get(vote.target_id) ?? []), nameOf(vote.voter_id)]);
    }
    return [...voters.entries()]
      .sort(([a, one], [b, two]) => Number(a === null) - Number(b === null) || two.length - one.length)
      .map(([target, names]) => ({
        key: target ?? 'pass',
        sign: target === null ? 'pass' as const : 'vote' as const,
        text: target === null
          ? t('summary.passes', { voters: names.join(', ') })
          : t('summary.votes', { voters: names.join(', '), target: nameOf(target) })
      }));
  };

  const rulesOf = (round: number, keys: string[]) => logs.filter(log => log.round === round && keys.includes(log.event?.key ?? ''));
  const outcomes = logs.filter(log => log.type === 'night_result' || log.type === 'lynch');
  const rounds = [...new Set([...outcomes, ...nightActions, ...votes].map(entry => entry.round))].sort((a, b) => a - b);
  if (rounds.length === 0) return null;

  const outcome = (log: GameLog) => <li key={log.id} className="woodcut-outcome">{describeLog(log, t)}</li>;

  return (
    <section className="woodcut-story">
      <h3 className="woodcut-subtitle">{t('summary.title')}</h3>
      <ol>
        {rounds.map(round => (
          <li key={round}>
            <h4>{t('summary.round', { round })}</h4>
            <ul>
              {rulesOf(round, NIGHT_EVENTS).map(outcome)}
              {describeNight(round).map(({ key, sign, text }) => <Deed key={key} sign={sign}>{text}</Deed>)}
              {outcomes.filter(log => log.round === round && log.type === 'night_result').map(outcome)}
              {rulesOf(round, DAY_EVENTS).map(outcome)}
              {describeVotes(round).map(({ key, sign, text }) => <Deed key={key} sign={sign}>{text}</Deed>)}
              {outcomes.filter(log => log.round === round && log.type === 'lynch').map(outcome)}
            </ul>
          </li>
        ))}
      </ol>
    </section>
  );
}
