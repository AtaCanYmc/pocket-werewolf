import { useEffect, useState } from 'react';
import { useGame } from '@/context/GameContext';
import { useTranslation } from '@/context/LanguageContext';
import { checkServer, ServerCheck, ServerProblem } from '@/lib/serverCheck';

/** Problems that stay until someone fixes them. A phone without a connection is not one. */
const LASTING: ServerProblem[] = ['paused', 'quotaUsed', 'wrongKey', 'secretKey', 'noDatabase', 'oldDatabase', 'signInsOff'];

/**
 * Says before a game what would break in the middle of it, for whoever runs the server:
 * most often a database that is older than the app.
 */
export default function ServerNotice({ isInvited, onOpenSettings }: { isInvited: boolean; onOpenSettings: () => void }) {
  const { credentials: { url, key } } = useGame();
  const { t } = useTranslation();
  const [check, setCheck] = useState<ServerCheck | null>(null);

  useEffect(() => {
    if (!url || !key) return;
    let isCurrent = true;
    void checkServer(url, key).then(result => { if (isCurrent) setCheck(result); });
    return () => { isCurrent = false; };
  }, [url, key]);

  if (!check?.problem || !LASTING.includes(check.problem)) return null;
  return (
    <section role="status" className="woodcut-notice">
      <strong>{t(isInvited ? 'home.serverProblemGuest' : 'home.serverProblem')}</strong>
      <p>{t(`serverProblems.${check.problem}`)}</p>
      {!isInvited && (
        <p className="woodcut-links">
          {check.fixUrl && <a href={check.fixUrl} target="_blank" rel="noopener noreferrer">{t('modals.fixInDashboard')}</a>}
          <button type="button" onClick={onOpenSettings}>{t('home.settingsLink')}</button>
        </p>
      )}
    </section>
  );
}
