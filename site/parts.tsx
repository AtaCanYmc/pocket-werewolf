import { ReactNode } from 'react';
import { LanguageCode, RoleId } from '@/types/game';
import { HILLS } from '@/woodcut/cuts';
import { TEXTS } from './texts';

/** Where players and the press can write */
export const HELP = 'help@pocketwerewolf.com.tr';

const LANGUAGES = Object.keys(TEXTS) as LanguageCode[];

/** The page of a role, the cards to print, the setup of a server or what the game keeps about people. Without one, the start page of a language. */
type PageName = RoleId | 'cards' | 'setup' | 'privacy';

/** Where a page is, seen from the first page of the website, which is in Turkish */
export const pathOf = (language: LanguageCode, page?: PageName) =>
  (language === 'tr' ? '' : `${language}/`)
  + (page === 'cards' || page === 'setup' || page === 'privacy' ? `${page}/` : page ? `roles/${page.replace(/(?<=.)[A-Z]/g, '-$&').toLowerCase()}/` : '');

/** The same page in the other languages. root leads from this page to the first one. */
export const LanguageNav = ({ language, root, page }: { language: LanguageCode; root: string; page?: PageName }) => (
  <nav className="languages" aria-label="Language">
    {LANGUAGES.map(code => (
      <a key={code} href={(root + pathOf(code, page)) || './'} hrefLang={code} lang={code} aria-current={code === language ? 'page' : undefined}>
        {TEXTS[code].languageName}
      </a>
    ))}
  </nav>
);

/** A section on paper of its own, with its hills in front of the end of the one before */
export const Page = ({ phase, className = '', children }: { phase: 'night' | 'day'; className?: string; children: ReactNode }) => (
  <section className={`woodcut-root page ${className}`} data-phase={phase}>
    <svg className="ridge" viewBox="-500 370 1400 42" preserveAspectRatio="none" aria-hidden="true">
      <path d={`${HILLS}V414H-1700Z`} />
    </svg>
    <div className="page-body">{children}</div>
  </section>
);

export const PlayButton = ({ language, playUrl }: { language: LanguageCode; playUrl: string }) => (
  <a className="button" href={playUrl}>{TEXTS[language].play}</a>
);
