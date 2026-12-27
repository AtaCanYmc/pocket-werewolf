import { ReactNode } from 'react';
import { LanguageCode, RoleId } from '@/types/game';
import { HILLS } from '@/woodcut/cuts';
import { TEXTS } from './texts';

/** Where players and the press can write */
export const HELP = 'help@pocketwerewolf.com.tr';
export const INSTAGRAM = 'https://www.instagram.com/pocketwerewolfs/';
export const TIKTOK = 'https://www.tiktok.com/@pocketwerewolf';
/** The trailer, because the game has no channel of its own */
export const YOUTUBE = 'https://www.youtube.com/watch?v=aGhv4UHsP_c';
/** The roles as plaques for a 3D printer, with names in English and Turkish */
export const PLAQUES = 'https://www.printables.com/model/1981166-werewolf-role-plaques-21-woodcut-tiles';

const LANGUAGES = Object.keys(TEXTS) as LanguageCode[];

/** The page of a role, the cards to print, the setup of a server, the game on a TV or what the game keeps about people. Without one, the start page of a language. */
type PageName = RoleId | 'cards' | 'setup' | 'tv' | 'privacy';

/** Where a page is, seen from the first page of the website, which is in Turkish */
export const pathOf = (language: LanguageCode, page?: PageName) =>
  (language === 'tr' ? '' : `${language}/`)
  + (page === 'cards' || page === 'setup' || page === 'tv' || page === 'privacy' ? `${page}/` : page ? `roles/${page.replace(/(?<=.)[A-Z]/g, '-$&').toLowerCase()}/` : '');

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

/** Bold for **names on the screen**, and code for `commands`. lang is the language of those names if it is another one. */
export const rich = (text: string, lang?: string): ReactNode[] => text.split(/(\*\*.+?\*\*|`.+?`)/).map((part, i) =>
  part.startsWith('**') ? <strong key={i} lang={lang}>{part.slice(2, -2)}</strong>
    : part.startsWith('`') ? <code key={i}>{part.slice(1, -1)}</code> : part);

/** A drawing of a window. The text beside it says the same, so a screen reader leaves it out. */
export const Screen = ({ address, isDark, lang, children }: { address: string; isDark?: boolean; lang?: string; children: ReactNode }) => (
  <div className="screen" data-dark={isDark || undefined} lang={lang} aria-hidden="true">
    <p className="screen-bar">{address}</p>
    <div>{children}</div>
  </div>
);

/** What to press, marked as in the game */
export const Press = ({ children }: { children: ReactNode }) => <span className="press">{children}</span>;

export const PlayButton = ({ language, playUrl }: { language: LanguageCode; playUrl: string }) => (
  <a className="button" href={playUrl}>{TEXTS[language].play}</a>
);
