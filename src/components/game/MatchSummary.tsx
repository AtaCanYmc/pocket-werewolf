import { ReactNode } from 'react';
import { useGame } from '@/context/GameContext';
import { useTranslation } from '@/context/LanguageContext';
import { GameLog, NightAction } from '@/types/game';
import { describeLog } from '@/utils/gameEvents';

/** Small cuts on a block of 24 x 24. */
const SIGNS: Record<NightAction['action_type'] | 'vote' | 'pass', string> = {
  werewolf_kill: 'M7 1L6 23L2 20ZM14 1L13 23L9 20ZM21 1L20 23L16 20Z',
  seer_inspect: 'M0 12Q12-1 24 12Q12 25 0 12ZM12 7A5 5 0 1 0 12 17A5 5 0 1 0 12 7ZM12 10A2 2 0 1 0 12 14A2 2 0 1 0 12 10Z',
  doctor_heal: 'M9 2H15V9H22V15H15V22H9V15H2V9H9Z',
  bodyguard_guard: 'M3 2H21V11Q21 19 12 23Q3 19 3 11ZM11 5V18H13V5Z',
  cupid_link: 'M12 22L2 12Q-1 6 4 3Q9 1 12 7Q15 1 20 3Q25 6 22 12Z',
  witch_heal: 'M8 1H16V4H15V8L22 20Q22 23 19 23H5Q2 23 2 20L9 8V4H8ZM11 12V15H8V17H11V20H13V17H16V15H13V12Z',
  witch_kill: 'M8 1H16V4H15V8L22 20Q22 23 19 23H5Q2 23 2 20L9 8V4H8ZM9 12L7.5 13.5L10.5 16.5L7.5 19.5L9 21L12 18L15 21L16.5 19.5L13.5 16.5L16.5 13.5L15 12L12 15Z',
  sorceress_inspect: 'M12 1A8 8 0 1 0 12 17A8 8 0 1 0 12 1ZM12 4A5 5 0 1 0 12 14A5 5 0 1 0 12 4ZM10 17H14V23H10Z',
  vote: 'M5 2L12 9L19 2L22 5L15 12L22 19L19 22L12 15L5 22L2 19L9 12L2 5Z',
  pass: 'M2 10H22V14H2Z'
};

/** The rules that pick_day_event() in the database can choose. */
const DAY_EVENTS = ['dayMajority', 'dayNoPass', 'dayLot'];

function Deed({ sign, children }: { sign: keyof typeof SIGNS; children: ReactNode }) {
  return (
    <li>
      <svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" fillRule="evenodd" d={SIGNS[sign]} /></svg>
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

  const rules = logs.filter(log => DAY_EVENTS.includes(log.event?.key ?? ''));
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
              {describeNight(round).map(({ key, sign, text }) => <Deed key={key} sign={sign}>{text}</Deed>)}
              {outcomes.filter(log => log.round === round && log.type === 'night_result').map(outcome)}
              {rules.filter(log => log.round === round).map(outcome)}
              {describeVotes(round).map(({ key, sign, text }) => <Deed key={key} sign={sign}>{text}</Deed>)}
              {outcomes.filter(log => log.round === round && log.type === 'lynch').map(outcome)}
            </ul>
          </li>
        ))}
      </ol>
    </section>
  );
}
