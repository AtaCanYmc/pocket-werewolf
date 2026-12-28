import { ReactNode, useState } from 'react';
import { useTranslation } from '@/context/LanguageContext';
import { forgetServerLink, saveSupabaseCredentials, serverFromLink } from '@/lib/supabase';
import Page from '@/woodcut/Page';

/** Asks before a link may connect the game to another server. Until then nothing of the game runs. */
export default function ServerQuestion({ children }: { children: ReactNode }) {
  const { t } = useTranslation();
  const [server, setServer] = useState(serverFromLink);
  if (!server) return children;

  const accept = () => {
    saveSupabaseCredentials(server.url, server.key, () => forgetServerLink());
  };
  const refuse = () => {
    forgetServerLink(true);
    setServer(null);
  };

  return (
    <div className="woodcut-root" data-phase="menu">
      <main className="h-[100dvh] flex flex-col">
        <Page
          actions={
            <>
              <button type="button" className="woodcut-button" data-main onClick={refuse}>{t('serverLink.refuse')}</button>
              <button type="button" className="woodcut-button" onClick={accept}>{t('serverLink.accept')}</button>
            </>
          }
        >
          <h1 className="woodcut-title">{t('serverLink.title')}</h1>
          <p className="woodcut-ask">{t('serverLink.explain')}</p>
          <p className="woodcut-ask break-all"><strong>{server.host}</strong></p>
          <p className="woodcut-ask">{t('serverLink.warning')}</p>
        </Page>
      </main>
    </div>
  );
}
