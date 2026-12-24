import { useGame } from '@/context/GameContext';
import { useTranslation } from '@/context/LanguageContext';
import { haptics } from '@/utils/haptics';
import { PageBody } from '@/woodcut/Page';
import SecretPage from '@/woodcut/SecretPage';

export default function RoleRevealPhase() {
  const { isHost, advanceToNight, loading } = useGame();
  const { t } = useTranslation();

  return (
    <PageBody
      actions={isHost ? (
        <>
          <p className="woodcut-lead">{t('roleReveal.hostHint')}</p>
          <button
            type="button"
            className="woodcut-button"
            data-main
            disabled={loading}
            onClick={() => {
              haptics.impact();
              advanceToNight();
            }}
          >
            {t(loading ? 'roleReveal.loading' : 'roleReveal.startNightBtn')}
          </button>
        </>
      ) : <p>{t('roleReveal.waitingHost')}</p>}
    >
      <h2 className="woodcut-title">{t('table.myRole')}</h2>
      <p className="woodcut-ask">{t('roleReveal.subtitle')}</p>
      <SecretPage />
    </PageBody>
  );
}
