import React from 'react';
import { ScrollText } from 'lucide-react';
import { useGame } from '@/context/GameContext';
import { useTranslation } from '@/context/LanguageContext';
import { GameLog, NightAction } from '@/types/game';
import { describeLog } from '@/utils/gameEvents';

const ACTION_ICONS: Record<NightAction['action_type'], string> = {
  werewolf_kill: '🐺',
  seer_inspect: '🔮',
  doctor_heal: '💉',
  bodyguard_guard: '🛡️',
  cupid_link: '💘',
  witch_heal: '🧪',
  witch_kill: '☠️',
  sorceress_inspect: '🌀'
};

/** The rules that pick_day_event() in the database can choose. */
const DAY_EVENTS = ['dayMajority', 'dayNoPass', 'dayLot'];

function Outcomes({ logs }: { logs: GameLog[] }) {
  const { t } = useTranslation();
  return (
    <ul className="space-y-1 text-xs font-semibold text-slate-900 dark:text-slate-100 empty:hidden">
      {logs.map(log => <li key={log.id}>{describeLog(log, t)}</li>)}
    </ul>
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
      text: `${ACTION_ICONS[type]} ${t(`summary.${type}`, { actor: actors.join(', '), target })}`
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
        text: target === null
          ? `🤐 ${t('summary.passes', { voters: names.join(', ') })}`
          : `🗳️ ${t('summary.votes', { voters: names.join(', '), target: nameOf(target) })}`
      }));
  };

  const rules = logs.filter(log => DAY_EVENTS.includes(log.event?.key ?? ''));
  const outcomes = logs.filter(log => log.type === 'night_result' || log.type === 'lynch');
  const rounds = [...new Set([...outcomes, ...nightActions, ...votes].map(entry => entry.round))].sort((a, b) => a - b);
  if (rounds.length === 0) return null;

  return (
    <section className="bg-surface border border-surface-border rounded-2xl p-4 sm:p-5 shadow-flat text-left space-y-3">
      <h3 className="font-gothic font-bold text-slate-900 dark:text-slate-100 text-sm sm:text-base flex items-center gap-2">
        <ScrollText className="w-4 h-4 text-indigo-700 dark:text-indigo-400" />
        <span>{t('summary.title')}</span>
      </h3>

      <ol className="space-y-3">
        {rounds.map(round => (
          <li key={round} className="p-3 rounded-xl bg-surface-light border border-surface-border space-y-1.5">
            <h4 className="text-[11px] font-mono font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-400">
              {t('summary.round', { round })}
            </h4>
            <ul className="space-y-1 text-xs text-slate-700 dark:text-slate-300 empty:hidden">
              {describeNight(round).map(({ key, text }) => <li key={key}>{text}</li>)}
            </ul>
            <Outcomes logs={outcomes.filter(log => log.round === round && log.type === 'night_result')} />
            <Outcomes logs={rules.filter(log => log.round === round)} />
            <ul className="space-y-1 text-xs text-slate-700 dark:text-slate-300 empty:hidden">
              {describeVotes(round).map(({ key, text }) => <li key={key}>{text}</li>)}
            </ul>
            <Outcomes logs={outcomes.filter(log => log.round === round && log.type === 'lynch')} />
          </li>
        ))}
      </ol>
    </section>
  );
}
