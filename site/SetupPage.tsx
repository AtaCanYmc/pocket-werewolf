import { LanguageCode } from '@/types/game';
import { LanguageNav, Page, pathOf, PlayButton, Press, rich, Screen } from './parts';
import { SETUP } from './setup';
import { TEXTS } from './texts';

const LINKS = {
  codespace: 'https://codespaces.new/AtaCanYmc/pocket-werewolf?devcontainer_path=.devcontainer%2Fsetup%2Fdevcontainer.json',
  account: 'https://supabase.com/dashboard',
  token: 'https://supabase.com/dashboard/account/tokens',
  tidy: 'https://github.com/codespaces'
};
const DETAILS = 'https://github.com/AtaCanYmc/pocket-werewolf/blob/main/docs/DEPLOYMENT.md#1-set-up-supabase';

const SCREENS = {
  codespace: (
    <Screen lang="en" address="github.com/codespaces/new">
      <strong>Create a new codespace</strong>
      <p>AtaCanYmc/pocket-werewolf</p>
      <Press>Create codespace</Press>
    </Screen>
  ),
  account: (
    <Screen lang="en" address="supabase.com/dashboard">
      <strong>Supabase</strong>
      <Press>Continue with GitHub</Press>
    </Screen>
  ),
  token: (
    <Screen lang="en" address="supabase.com/dashboard/account/tokens">
      <strong>Generate token</strong>
      <p>Need a token with full access to your account? <u>Create legacy token</u></p>
      <p className="field"><span>Name</span><span>werewolf</span></p>
      <p className="field"><span>Expires in</span><span>1 hour</span></p>
      <Press>Generate token</Press>
    </Screen>
  ),
  paste: (
    <Screen lang="en" address="Terminal" isDark>
      <p>3. Paste the token. It stays invisible: <span className="caret" /></p>
      <p>Waiting for the project to be ready. A new one takes a few minutes.</p>
      <p>Installing the database of the game.</p>
    </Screen>
  ),
  share: (
    <Screen lang="en" address="Terminal" isDark>
      <p>Testing the server as a player.</p>
      <p>Your server is ready. Everyone who plays on it opens this link once:</p>
      <p><mark>https://pocketwerewolf.com.tr/?sb_url=…</mark></p>
    </Screen>
  ),
  tidy: (
    <Screen lang="en" address="github.com/codespaces">
      <p className="field"><strong>pocket-werewolf</strong><span>•••</span></p>
      <Press>Delete</Press>
    </Screen>
  )
};

interface SetupPageProps {
  language: LanguageCode;
  playUrl: string;
  /** From this page to the first one of the website, which is in Turkish */
  root: string;
}

/** How someone who has never seen a dashboard gets a server of their own. */
export default function SetupPage({ language, playUrl, root }: SetupPageProps) {
  const t = SETUP[language];
  const { end } = TEXTS[language];
  return (
    <>
      <header className="woodcut-root role-top" data-phase="night">
        <div className="role-bar">
          <a href={root + pathOf(language)}>Pocket Werewolf</a>
          <LanguageNav language={language} root={root} page="setup" />
        </div>
        <div className="cards-intro">
          <h1>{t.title}</h1>
          <p className="lede">{t.lede}</p>
          <ul className="tips"><li>{t.notNeeded}</li><li>{t.needs}</li></ul>
        </div>
      </header>

      <main>
        <Page phase="day">
          <ol className="steps">
            {(Object.keys(SCREENS) as (keyof typeof SCREENS)[]).map((step, i) => (
              <li key={step}>
                <div>
                  <h2><span>{i + 1}.</span> {t.steps[step].title}</h2>
                  {t.steps[step].text.map(text => <p key={text}>{rich(text, 'en')}</p>)}
                  {step in LINKS && (
                    <p><a href={LINKS[step as keyof typeof LINKS]} target="_blank" rel="noopener noreferrer">{t.open[step as keyof typeof LINKS]}</a></p>
                  )}
                </div>
                {SCREENS[step]}
              </li>
            ))}
          </ol>
        </Page>

        <Page phase="night" className="table">
          <h2>{t.helpTitle}</h2>
          <dl>
            {t.help.map(([when, then]) => <div key={when}><dt>{when}</dt><dd>{rich(then, 'en')}</dd></div>)}
          </dl>
          <p className="details"><a href={DETAILS}>{t.byHand}</a></p>
        </Page>

        <Page phase="day" className="end">
          <h2>{end.title}</h2>
          <p>{end.text}</p>
          <PlayButton language={language} playUrl={playUrl} />
        </Page>
      </main>
    </>
  );
}
