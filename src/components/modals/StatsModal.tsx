import React from 'react';
import { X } from 'lucide-react';
import Modal from '@/components/common/Modal';
import { ROLES } from '@/config/roles';
import { useTranslation } from '@/context/LanguageContext';
import { BADGES, hasBadge, playerStats } from '@/utils/playerStats';

/** The games this player finished on this device, and the badges they earned. */
export default function StatsModal({ onClose }: { onClose: () => void }) {
  const { t } = useTranslation();
  const stats = playerStats.use();
  const roles = Object.values(ROLES)
    .map(role => ({ role, played: 0, won: 0, ...stats.roles[role.id] }))
    .filter(entry => entry.played > 0)
    .sort((a, b) => b.played - a.played);
  const totals = [
    { key: 'played', value: stats.played },
    { key: 'winRate', value: stats.played ? `${Math.round((stats.won / stats.played) * 100)}%` : '–' },
    { key: 'survived', value: stats.survived },
    { key: 'bestStreak', value: stats.bestStreak }
  ];

  const handleClear = () => {
    if (window.confirm(t('stats.clearConfirm'))) playerStats.clear();
  };

  return (
    <Modal label={t('stats.title')} onClose={onClose}>
      <div className="bg-surface border border-surface-border rounded-2xl w-full max-w-lg shadow-2xl overflow-hidden flex flex-col max-h-[92dvh]">
        <div className="flex items-center justify-between px-4 sm:px-5 py-2 border-b border-surface-border bg-surface-light">
          <h2 className="font-gothic font-bold text-base text-slate-900 dark:text-slate-100">🏆 {t('stats.title')}</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label={t('modals.close')}
            className="touch-target flex items-center justify-center rounded-xl text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div tabIndex={0} role="group" aria-label={t('stats.title')} className="p-4 sm:p-5 overflow-y-auto overscroll-contain space-y-5">
          <dl className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-center">
            {totals.map(({ key, value }) => (
              <div key={key} className="flex flex-col-reverse p-3 rounded-xl bg-surface-light border border-surface-border">
                <dt className="text-[11px] text-slate-600 dark:text-slate-400">{t(`stats.${key}`)}</dt>
                <dd className="text-2xl font-bold font-mono text-slate-900 dark:text-slate-100">{value}</dd>
              </div>
            ))}
          </dl>

          <section className="space-y-2">
            <h3 className="font-gothic font-bold text-sm text-slate-900 dark:text-slate-100">{t('stats.badgesTitle')}</h3>
            <ul className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {BADGES.map(badge => {
                const earned = hasBadge(stats, badge);
                return (
                  <li
                    key={badge.id}
                    className={`p-3 rounded-xl border flex items-center gap-3 ${
                      earned ? 'bg-amber-50 dark:bg-amber-950/20 border-amber-500/40' : 'bg-surface-light border-surface-border'
                    }`}
                  >
                    <span className={`text-2xl ${earned ? '' : 'grayscale opacity-50'}`} aria-hidden="true">{badge.icon}</span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-sm font-semibold text-slate-900 dark:text-slate-100">{t(`stats.badges.${badge.id}.name`)}</span>
                      <span className="block text-xs text-slate-600 dark:text-slate-400">{t(`stats.badges.${badge.id}.desc`)}</span>
                    </span>
                    <span className="text-xs font-mono text-slate-600 dark:text-slate-400">
                      {earned ? <span role="img" aria-label={t('stats.earned')}>✓</span> : `${badge.count(stats)}/${badge.goal}`}
                    </span>
                  </li>
                );
              })}
            </ul>
          </section>

          {roles.length > 0 && (
            <section className="space-y-2">
              <h3 className="font-gothic font-bold text-sm text-slate-900 dark:text-slate-100">{t('stats.rolesTitle')}</h3>
              <ul className="space-y-1.5">
                {roles.map(({ role, played, won }) => (
                  <li key={role.id} className="flex items-center gap-3 text-sm text-slate-900 dark:text-slate-100">
                    <img src={role.image} alt="" className="w-8 h-8 rounded-lg object-cover" />
                    <span className="flex-1 truncate">{t(`roles.${role.id}.name`)}</span>
                    <span className="text-xs text-slate-600 dark:text-slate-400">{t('stats.line', { played, won })}</span>
                  </li>
                ))}
              </ul>
            </section>
          )}

          <div className="text-center text-xs text-slate-600 dark:text-slate-400">
            <p>{t('stats.hint')}</p>
            {stats.played > 0 && (
              <button type="button" onClick={handleClear} className="touch-target underline underline-offset-4 hover:text-rose-700 dark:hover:text-rose-400">
                {t('stats.clear')}
              </button>
            )}
          </div>
        </div>
      </div>
    </Modal>
  );
}
