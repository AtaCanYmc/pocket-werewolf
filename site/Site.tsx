import { ReactNode } from 'react';
import { ROLES } from '@/config/roles';
import { LanguageCode, RoleId, Team } from '@/types/game';
import { FACTION_MARKS, HILLS } from '@/woodcut/cuts';
import Head from '@/woodcut/Head';
import RoleCut from '@/woodcut/RoleCut';
import WolfAndSun from '@/woodcut/WolfAndSun';
import { SiteText, TEXTS } from './texts';

const REPOSITORY = 'https://github.com/AtaCanYmc/pocket-werewolf';
const TRAILER = 'https://youtu.be/p_DoCfhigFc';
/** One for each name in the texts */
const HEADWEAR = ['👨‍🌾', '🕵️', '🌙', '👑', '🔮'];
const SUMS = ['12', '13', '15', '11'];

interface SiteProps {
  language: LanguageCode;
  playUrl: string;
  /** From this page to the first one, which is in Turkish */
  root: string;
  roles: Record<RoleId, { name: string; desc: string }>;
}

/** The hills of the next page, in front of the end of this one */
const Ridge = () => (
  <svg className="ridge" viewBox="-500 370 1400 42" preserveAspectRatio="none" aria-hidden="true">
    <path d={`${HILLS}V414H-1700Z`} />
  </svg>
);

const Page = ({ phase, className = '', children }: { phase: 'night' | 'day'; className?: string; children: ReactNode }) => (
  <section className={`woodcut-root page ${className}`} data-phase={phase}>
    <Ridge />
    <div className="page-body">{children}</div>
  </section>
);

/** A page of the game at night. The names leave out the first one, whose phone it is. */
function Phone({ label, title, names, answers, marked }: {
  label: string; title: string; names: string[]; answers?: string[]; marked?: number;
}) {
  return (
    <figure className="phone">
      <figcaption>{label}</figcaption>
      <p className="phone-title">{title}</p>
      <ul>
        {names.map((name, i) => (
          <li key={name} data-marked={i === marked ? '' : undefined}>
            <Head id={name} avatar={HEADWEAR[i + 1]} isAlive />
            <span>{answers?.[i] ?? name}</span>
          </li>
        ))}
      </ul>
    </figure>
  );
}

const Cta = ({ t, playUrl }: { t: SiteText; playUrl: string }) => (
  <a className="button" href={playUrl}>{t.play}</a>
);

export default function Site({ language, playUrl, root, roles }: SiteProps) {
  const t = TEXTS[language];
  const [, victim, ...rest] = t.names;
  const living = [t.names[0], ...rest];
  const team = (wanted: Team) => (Object.keys(ROLES) as RoleId[]).filter(id => ROLES[id].team === wanted);

  return (
    <>
      <header className="woodcut-root hero" data-phase="night">
        <nav aria-label="Language">
          {(Object.keys(TEXTS) as LanguageCode[]).map(code => (
            <a key={code} href={code === 'tr' ? root : `${root}${code}/`} hrefLang={code} lang={code} aria-current={code === language ? 'page' : undefined}>
              {TEXTS[code].languageName}
            </a>
          ))}
        </nav>
        <div className="hero-art"><WolfAndSun /></div>
        <div className="hero-text">
          <h1>Pocket Werewolf</h1>
          <p className="lede">{t.lede}</p>
          <p className="actions">
            <Cta t={t} playUrl={playUrl} />
            <a href={TRAILER}>{t.trailer}</a>
          </p>
          <p>{t.terms}</p>
        </div>
      </header>

      <main>
        <Page phase="night" className="night">
          <div className="words">
            <h2>{t.night.title}</h2>
            <p>{t.night.text}</p>
          </div>
          <div className="phones">
            <Phone label={t.night.awake} title={t.night.hunt} names={t.names.slice(1)} marked={0} />
            <Phone label={t.night.asleep} title={t.night.sleep} names={t.names.slice(1)} answers={SUMS} marked={1} />
            <p>{t.night.same}</p>
          </div>
        </Page>

        <Page phase="day" className="dawn">
          <div className="words">
            <h2>{t.dawn.title}</h2>
            <p>{t.dawn.text}</p>
          </div>
          <figure className="dead">
            <Head id={victim} avatar={HEADWEAR[1]} isAlive={false} />
            <figcaption>{t.dawn.dead}</figcaption>
          </figure>
        </Page>

        <section className="woodcut-root page day" data-phase="day">
          <div className="page-body">
            <div className="words">
              <h2>{t.day.title}</h2>
              <p>{t.day.text}</p>
              <p>{t.day.ending}</p>
            </div>
            <Vote t={t} living={living} />
          </div>
        </section>

        <Page phase="night" className="roles">
          <div className="words">
            <h2>{t.roles.title}</h2>
            <p>{t.roles.text}</p>
          </div>
          {(['good', 'evil', 'neutral'] as const).map(side => (
            <section key={side}>
              <h3>
                <svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d={FACTION_MARKS[side]} /></svg>
                {t.roles[side]}
              </h3>
              <ul className="cards">
                {team(side).map(id => (
                  <li key={id}>
                    <RoleCut role={id} />
                    <div>
                      <h4>{roles[id].name}</h4>
                      <p>{roles[id].desc}</p>
                    </div>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </Page>

        <Page phase="day" className="table">
          <h2>{t.table.title}</h2>
          <dl>
            {t.table.rows.map(([when, then]) => (
              <div key={when}><dt>{when}</dt><dd>{then}</dd></div>
            ))}
          </dl>
        </Page>

        <Page phase="night" className="end">
          <h2>{t.end.title}</h2>
          <p>{t.end.text}</p>
          <Cta t={t} playUrl={playUrl} />
          <footer>
            <a href={REPOSITORY}>{t.footer.source}</a>
            <a href={`${REPOSITORY}/blob/main/docs/ROLES.md`}>{t.footer.roles}</a>
            <span>{t.footer.author}</span>
          </footer>
        </Page>
      </main>
    </>
  );
}

function Vote({ t, living }: { t: SiteText; living: string[] }) {
  const votes = [undefined, 3, undefined, 1];
  return (
    <ul className="vote">
      {living.map((name, i) => (
        <li key={name} data-marked={i === 1 ? '' : undefined}>
          <Head id={name} avatar={HEADWEAR[t.names.indexOf(name)]} isAlive />
          <span>{name}</span>
          {votes[i] && <small>{t.day.votes.replace('{count}', String(votes[i]))}</small>}
        </li>
      ))}
    </ul>
  );
}
