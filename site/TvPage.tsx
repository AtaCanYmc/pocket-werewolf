import { QRCodeSVG } from 'qrcode.react';
import { LanguageCode } from '@/types/game';
import { LanguageNav, Page, pathOf, PlayButton, Press, rich, Screen } from './parts';
import { TEXTS } from './texts';
import { TV } from './tv';

const ADDRESS = 'pocketwerewolf.com.tr/?tv';
const BROWSER = 'https://play.google.com/store/apps/details?id=com.phlox.tvwebbrowser';
const CODE = 'WOLFTV';

interface TvPageProps {
  language: LanguageCode;
  playUrl: string;
  /** From this page to the first one of the website, which is in Turkish */
  root: string;
  /** What the game calls them, so that the guide cannot name them differently */
  buttons: Record<'invite' | 'show' | 'open' | 'narrator' | 'sound' | 'on', string>;
}

/** How a room gets onto the TV in the living room. */
export default function TvPage({ language, playUrl, root, buttons }: TvPageProps) {
  const t = TV[language];
  const { end } = TEXTS[language];
  const fill = (text: string) => rich(text.replace(/\{(\w+)\}/g, (_, name: keyof typeof buttons) => `**${buttons[name]}**`));

  const screens = {
    browser: (
      <Screen address={t.drawing.apps}>
        <Press>TV Bro</Press>
      </Screen>
    ),
    address: (
      <Screen address={ADDRESS}>
        <strong className="screen-code">{CODE}</strong>
        {/* Leads to the game, in case someone scans the drawing */}
        <QRCodeSVG value={playUrl} marginSize={4} fgColor="#16211f" bgColor="#cbd8d1" className="screen-qr" />
      </Screen>
    ),
    scan: (
      <Screen address={t.drawing.phone}>
        <strong className="screen-code">{CODE}</strong>
        <Press>{buttons.open}</Press>
      </Screen>
    ),
    play: (
      <Screen address={t.drawing.tv}>
        <p className="field"><strong>{buttons.narrator}</strong><span>{buttons.on}</span></p>
        <p className="field"><strong>{buttons.sound}</strong><span>{buttons.on}</span></p>
      </Screen>
    )
  };

  return (
    <>
      <header className="woodcut-root role-top" data-phase="night">
        <div className="role-bar">
          <a href={root + pathOf(language) || './'}>Pocket Werewolf</a>
          <LanguageNav language={language} root={root} page="tv" />
        </div>
        <div className="cards-intro">
          <h1>{t.title}</h1>
          <p className="lede">{t.lede}</p>
          <ul className="tips"><li>{t.shows}</li><li><strong>{t.never}</strong> {t.why}</li></ul>
        </div>
      </header>

      <main>
        <Page phase="day">
          <ol className="steps">
            {(Object.keys(screens) as (keyof typeof screens)[]).map((step, i) => (
              <li key={step}>
                <div>
                  <h2><span>{i + 1}.</span> {t.steps[step].title}</h2>
                  {t.steps[step].text.map(text => <p key={text}>{fill(text)}</p>)}
                  {step === 'browser' && <p><a href={BROWSER} target="_blank" rel="noopener noreferrer">{t.openBrowser}</a></p>}
                </div>
                {screens[step]}
              </li>
            ))}
          </ol>
        </Page>

        <Page phase="night" className="table">
          <h2>{t.helpTitle}</h2>
          <dl>
            {t.help.map(([when, then]) => <div key={when}><dt>{when}</dt><dd>{fill(then)}</dd></div>)}
          </dl>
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
