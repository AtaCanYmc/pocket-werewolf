import { LanguageCode } from '@/types/game';
import { LanguageNav, Page, pathOf, PlayButton } from './parts';
import { PRIVACY } from './privacy';
import { TEXTS } from './texts';

const CONTACT = 'https://github.com/AtaCanYmc/pocket-werewolf/blob/main/SECURITY.md#reporting-procedure';

interface PrivacyPageProps {
  language: LanguageCode;
  playUrl: string;
  /** From this page to the first one of the website, which is in Turkish */
  root: string;
}

export default function PrivacyPage({ language, playUrl, root }: PrivacyPageProps) {
  const t = PRIVACY[language];
  const { end } = TEXTS[language];
  return (
    <>
      <header className="woodcut-root role-top" data-phase="night">
        <div className="role-bar">
          <a href={root + pathOf(language) || './'}>Pocket Werewolf</a>
          <LanguageNav language={language} root={root} page="privacy" />
        </div>
        <div className="cards-intro">
          <h1>{t.title}</h1>
          <p className="lede">{t.lede}</p>
          <ul className="tips"><li>{t.scope}</li><li>{t.updated}</li></ul>
        </div>
      </header>

      <main>
        <Page phase="day" className="table">
          <dl>
            {t.rows.map(([question, answer]) => <div key={question}><dt>{question}</dt><dd>{answer}</dd></div>)}
          </dl>
          <p className="details"><a href={CONTACT}>{t.contact}</a></p>
        </Page>

        <Page phase="night" className="end">
          <h2>{end.title}</h2>
          <p>{end.text}</p>
          <PlayButton language={language} playUrl={playUrl} />
        </Page>
      </main>
    </>
  );
}
