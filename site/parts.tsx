import { ReactNode } from 'react';
import { LanguageCode, RoleId } from '@/types/game';
import { HILLS } from '@/woodcut/cuts';
import { TEXTS } from './texts';

const LANGUAGES = Object.keys(TEXTS) as LanguageCode[];

/** Where a page is, seen from the first page of the website, which is in Turkish */
export const pathOf = (language: LanguageCode, role?: RoleId) =>
  (language === 'tr' ? '' : `${language}/`)
  + (role ? `roles/${role.replace(/(?<=.)[A-Z]/g, '-$&').toLowerCase()}/` : '');

/** The same page in the other languages. root leads from this page to the first one. */
export const LanguageNav = ({ language, root, role }: { language: LanguageCode; root: string; role?: RoleId }) => (
  <nav className="languages" aria-label="Language">
    {LANGUAGES.map(code => (
      <a key={code} href={(root + pathOf(code, role)) || './'} hrefLang={code} lang={code} aria-current={code === language ? 'page' : undefined}>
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
