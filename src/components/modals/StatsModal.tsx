import { ROLES } from '@/config/roles';
import MoveRecord from '@/components/modals/MoveRecord';
import { useTranslation } from '@/context/LanguageContext';
import { BADGES, hasBadge, playerStats } from '@/utils/playerStats';
import RoleCut from '@/woodcut/RoleCut';
import Sheet from '@/woodcut/Sheet';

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
    <Sheet title={t('stats.title')} onClose={onClose}>
      <dl className="woodcut-totals">
        {totals.map(({ key, value }) => (
          <div key={key}>
            <dt>{t(`stats.${key}`)}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>

      <div className="woodcut-record">
        {roles.length > 0 && (
          <section>
            <h3 className="woodcut-subtitle">{t('stats.rolesTitle')}</h3>
            <ul className="woodcut-register">
              {roles.map(({ role, played, won }) => (
                <li key={role.id} className="woodcut-line">
                  <RoleCut role={role.id} />
                  <span className="min-w-0 py-2">
                    <span className="block">{t(`roles.${role.id}.name`)}</span>
                    <span className="block text-base font-normal">{t('stats.line', { played, won })}</span>
                  </span>
                </li>
              ))}
            </ul>
          </section>
        )}
        <section>
          <h3 className="woodcut-subtitle">{t('stats.badgesTitle')}</h3>
          <ul className="woodcut-register">
            {BADGES.map(badge => (
              <li key={badge.id} className="woodcut-line">
                <span className="min-w-0 py-2">
                  <span className="block">{t(`stats.badges.${badge.id}.name`)}</span>
                  <span className="block text-base font-normal">{t(`stats.badges.${badge.id}.desc`)}</span>
                </span>
                {hasBadge(stats, badge)
                  ? <span className="woodcut-seal" role="img" aria-label={t('stats.earned')}>✓</span>
                  : <span className="woodcut-tag">{badge.count(stats)}/{badge.goal}</span>}
              </li>
            ))}
          </ul>
        </section>
      </div>

      <MoveRecord />

      <p className="woodcut-hint">
        {t('stats.hint')}{' '}
        {stats.played > 0 && <button type="button" onClick={handleClear}>{t('stats.clear')}</button>}
      </p>
    </Sheet>
  );
}
