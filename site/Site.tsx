import { ROLES } from '@/config/roles';
import { LanguageCode, RoleId, Team } from '@/types/game';
import { FACTION_MARKS } from '@/woodcut/cuts';
import Head from '@/woodcut/Head';
import RoleCut from '@/woodcut/RoleCut';
import WolfAndSun from '@/woodcut/WolfAndSun';
import { HELP, INSTAGRAM, LanguageNav, Page, pathOf, PlayButton, TIKTOK, YOUTUBE } from './parts';
import { PRIVACY } from './privacy';
import { SETUP } from './setup';
import { SiteText, TEXTS } from './texts';
import { TV } from './tv';

const REPOSITORY = 'https://github.com/AtaCanYmc/pocket-werewolf';
const NPM_ORG = 'https://www.npmjs.com/org/pocket-werewolf';
const AI_GUIDE = `${REPOSITORY}/blob/main/packages/mcp/README.md`;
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

export default function Site({ language, playUrl, root, roles }: SiteProps) {
  const t = TEXTS[language];
  const [, victim, ...rest] = t.names;
  const living = [t.names[0], ...rest];
  const team = (wanted: Team) => (Object.keys(ROLES) as RoleId[]).filter(id => ROLES[id].team === wanted);

  return (
    <>
      <header className="woodcut-root hero" data-phase="night">
        <LanguageNav language={language} root={root} />
        <div className="hero-art"><WolfAndSun /></div>
        <div className="hero-text">
          <h1>Pocket Werewolf</h1>
          <p className="lede">{t.lede}</p>
          <p className="actions">
            <PlayButton language={language} playUrl={playUrl} />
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
            <h2 id="roles">{t.roles.title}</h2>
            <p>{t.roles.text}</p>
            <p><a href={root + pathOf(language, 'cards')}>{t.cards.link}</a></p>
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
                      <h4><a href={root + pathOf(language, id)}>{roles[id].name}</a></h4>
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
          <p className="details"><a href={root + pathOf(language, 'tv')}>{TV[language].link}</a></p>
          <p className="details"><a href={AI_GUIDE}>{t.table.ai}</a></p>
        </Page>

        <Page phase="night" className="end">
          <h2>{t.end.title}</h2>
          <p>{t.end.text}</p>
          <PlayButton language={language} playUrl={playUrl} />
          <footer>
            <a href={root + pathOf(language, 'setup')}>{SETUP[language].link}</a>
            <a href={root + pathOf(language, 'privacy')}>{PRIVACY[language].link}</a>
            <a href={REPOSITORY}>{t.footer.source}</a>
            <a href={NPM_ORG}>{t.footer.devkit}</a>
            <a href={`${REPOSITORY}/blob/main/docs/ROLES.md`}>{t.footer.roles}</a>
            <a href={INSTAGRAM}>Instagram</a>
            <a href={TIKTOK}>TikTok</a>
            <a href={YOUTUBE}>YouTube</a>
            <a href={`mailto:${HELP}`}>{HELP}</a>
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
