import { Component, ReactNode } from 'react';
import { useTranslation } from '@/context/LanguageContext';
import { reportError } from '@/utils/errorReports';
import { giveUpSeat } from '@/utils/phoneSeats';
import { getActiveRoom } from '@/utils/session';
import Page from '@/woodcut/Page';

/** Shown instead of a white page. Loading the app again leads back to the room. */
function CrashPage() {
  const { t } = useTranslation();
  const isInRoom = getActiveRoom() !== null;
  const reload = () => window.location.reload();

  return (
    <div className="woodcut-root" data-phase="menu">
      <main className="h-[100dvh] flex flex-col">
        <Page
          actions={
            <>
              <button type="button" className="woodcut-button" data-main onClick={reload}>
                {t(isInRoom ? 'crash.backToRoom' : 'crash.reload')}
              </button>
              {isInRoom && (
                <button type="button" className="woodcut-button" onClick={() => { giveUpSeat(); reload(); }}>
                  {t('connection.giveUp')}
                </button>
              )}
            </>
          }
        >
          <h1 className="woodcut-title">{t('crash.title')}</h1>
          <p role="alert" className="woodcut-ask">{t(isInRoom ? 'crash.inRoom' : 'crash.explain')}</p>
        </Page>
      </main>
    </div>
  );
}

/** Catches mistakes in the code that draws the pages. React offers this only to classes. */
export default class CrashGuard extends Component<{ children: ReactNode }, { hasCrashed: boolean }> {
  state = { hasCrashed: false };

  static getDerivedStateFromError() {
    return { hasCrashed: true };
  }

  componentDidCatch(error: unknown) {
    void reportError(error);
  }

  render() {
    return this.state.hasCrashed ? <CrashPage /> : this.props.children;
  }
}
