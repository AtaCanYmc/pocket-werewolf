import React from 'react';
import { ScrollText } from 'lucide-react';
import { useGame } from '@/context/GameContext';
import { useTranslation } from '@/context/LanguageContext';
import { NightAction } from '@/types/game';
import { describeLog } from '@/utils/gameEvents';

const ACTION_ICONS: Record<NightAction['action_type'], string> = {
  werewolf_kill: '🐺',
  seer_inspect: '🔮',
  doctor_heal: '💉',
  bodyguard_guard: '🛡️',
  witch_heal: '🧪',
  witch_kill: '☠️',
  sorceress_inspect: '🌀'
};

/** What happened in each round of a finished game, including the secret night actions. */
export default function MatchSummary() {
  const { players, nightActions: allActions, logs } = useGame();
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

  const outcomes = logs.filter(log => log.type === 'night_result' || log.type === 'lynch');
  const rounds = [...new Set([...outcomes, ...nightActions].map(entry => entry.round))].sort((a, b) => a - b);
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
            <ul className="space-y-1 text-xs text-slate-700 dark:text-slate-300">
              {describeNight(round).map(({ key, text }) => <li key={key}>{text}</li>)}
            </ul>
            <ul className="space-y-1 text-xs font-semibold text-slate-900 dark:text-slate-100">
              {outcomes.filter(log => log.round === round).map(log => <li key={log.id}>{describeLog(log, t)}</li>)}
            </ul>
          </li>
        ))}
      </ol>
    </section>
  );
}
