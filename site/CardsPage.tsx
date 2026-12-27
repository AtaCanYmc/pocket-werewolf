import { ROLES } from '@/config/roles';
import { LanguageCode, RoleId } from '@/types/game';
import { FACTION_MARKS } from '@/woodcut/cuts';
import RoleCut from '@/woodcut/RoleCut';
import WolfAndSun from '@/woodcut/WolfAndSun';
import { LanguageNav, Page, pathOf, PLAQUES, PlayButton } from './parts';
import { ROLE_PAGES } from './roles';
import { TEXTS } from './texts';

/** Nine cards of 63 x 88 mm fit on a sheet of A4 or Letter. The roles a game has several of fill the third sheet. */
const PER_SHEET = 9;
const CARDS: RoleId[] = [
  ...(Object.keys(ROLES) as RoleId[]),
  ...Array<RoleId>(2).fill('Werewolf'),
  ...Array<RoleId>(4).fill('Villager')
];
const SHEETS = Array.from({ length: CARDS.length / PER_SHEET }, (_, i) => CARDS.slice(i * PER_SHEET, (i + 1) * PER_SHEET));

interface CardsPageProps {
  language: LanguageCode;
  playUrl: string;
  /** From this page to the first one of the website, which is in Turkish */
  root: string;
  roles: Record<RoleId, { name: string; desc: string }>;
}

export default function CardsPage({ language, playUrl, root, roles }: CardsPageProps) {
  const { cards: t, end } = TEXTS[language];
  return (
    <>
      <header className="woodcut-root role-top" data-phase="night">
        <div className="role-bar">
          <a href={`${root}${pathOf(language)}#roles`}>{ROLE_PAGES[language].back}</a>
          <LanguageNav language={language} root={root} page="cards" />
        </div>
        <div className="cards-intro">
          <h1>{t.title}</h1>
          <p className="lede">{t.lede}</p>
          <button type="button" className="button" id="print">{t.print}</button>
          <ul className="tips">{t.notes.map(note => <li key={note}>{note}</li>)}</ul>
          <p className="plaques">{t.plaques} <a href={PLAQUES}>{t.plaquesLink}</a></p>
        </div>
        <script dangerouslySetInnerHTML={{ __html: "document.getElementById('print').onclick = () => print();" }} />
      </header>

      <main>
        <Page phase="day" className="print">
          {SHEETS.map((sheet, i) => (
            <ul key={i} className="sheet">
              {sheet.map((id, j) => (
                <li key={j}>
                  <RoleCut role={id} />
                  <h2>
                    <svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d={FACTION_MARKS[ROLES[id].team]} /></svg>
                    {roles[id].name}
                  </h2>
                  <p>{roles[id].desc}</p>
                </li>
              ))}
            </ul>
          ))}
          <div className="sheet backs" aria-hidden="true">
            {Array.from({ length: PER_SHEET }, (_, i) => <div key={i}><WolfAndSun /></div>)}
          </div>
        </Page>

        <Page phase="night" className="end">
          <h2>{end.title}</h2>
          <p>{t.phones}</p>
          <PlayButton language={language} playUrl={playUrl} />
        </Page>
      </main>
    </>
  );
}
