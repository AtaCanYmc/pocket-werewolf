import { CSSProperties } from 'react';
import { ROLE_FIGURES } from '@/config/roleFigures';
import { ROLES } from '@/config/roles';
import { LanguageCode, RoleId } from '@/types/game';
import { FACTION_MARKS } from '@/woodcut/cuts';
import RoleCut from '@/woodcut/RoleCut';
import { LanguageNav, Page, pathOf, PlayButton } from './parts';
import { ROLE_PAGES } from './roles';
import { TEXTS } from './texts';

interface RolePageProps {
  role: RoleId;
  language: LanguageCode;
  playUrl: string;
  /** From this page to the first one of the website, which is in Turkish */
  root: string;
  roles: Record<RoleId, { name: string; desc: string }>;
  /** Texts of the role guide in the game */
  guide: { roleFigures: string; roleFiguresHint: string };
}

export default function RolePage({ role, language, playUrl, root, roles, guide }: RolePageProps) {
  const t = ROLE_PAGES[language];
  const home = TEXTS[language];
  const { team } = ROLES[role];
  const { rules, tips } = t.roles[role];
  const figures = ROLE_FIGURES[role];
  // The name is set as large as its longest word allows, so that none is split
  const longestWord = Math.max(...roles[role].name.split(' ').map(word => word.length));
  const others = (Object.keys(ROLES) as RoleId[]).filter(id => ROLES[id].team === team && id !== role);

  return (
    <>
      <header className="woodcut-root role-top" data-phase="night">
        <div className="role-bar">
          <a href={`${root}${pathOf(language)}#roles`}>{t.back}</a>
          <LanguageNav language={language} root={root} role={role} />
        </div>
        <div className="role-intro">
          <RoleCut role={role} />
          <div>
            <p className="side">
              <svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d={FACTION_MARKS[team]} /></svg>
              {home.roles[team]}
            </p>
            <h1 style={{ '--letters': longestWord } as CSSProperties}>{roles[role].name}</h1>
            <p className="lede">{roles[role].desc}</p>
          </div>
        </div>
      </header>

      <main>
        <Page phase="day" className="role-text">
          <section className="words">
            <h2>{t.rules}</h2>
            <p>{rules}</p>
            <h3>{t.figures}</h3>
            <p>{guide.roleFigures.replace(/\{(\w+)\}/g, (_, key: keyof typeof figures) => String(figures[key]))}</p>
            <p className="hint">{guide.roleFiguresHint}</p>
          </section>
          <section className="words">
            <h2>{t.tips}</h2>
            <ul className="tips">{tips.map(tip => <li key={tip}>{tip}</li>)}</ul>
          </section>
        </Page>

        <Page phase="night" className="end">
          <h2>{home.end.title}</h2>
          <p>{home.end.text}</p>
          <PlayButton language={language} playUrl={playUrl} />
          <nav className="others" aria-labelledby="others">
            <h3 id="others">{home.roles[team]}</h3>
            <ul>
              {others.map(id => <li key={id}><a href={root + pathOf(language, id)}><RoleCut role={id} />{roles[id].name}</a></li>)}
            </ul>
          </nav>
        </Page>
      </main>
    </>
  );
}
