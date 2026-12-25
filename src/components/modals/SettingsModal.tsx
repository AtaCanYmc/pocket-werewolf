import { FormEvent, useState } from 'react';
import NarratorSwitch from '@/components/common/NarratorSwitch';
import RoomSoundSwitch from '@/components/common/RoomSoundSwitch';
import { useGame } from '@/context/GameContext';
import { useTranslation } from '@/context/LanguageContext';
import { checkServer, parseProjectRef, ServerCheck } from '@/lib/serverCheck';
import { buildSetupShareUrl, getSupabaseCredentials, saveSupabaseCredentials } from '@/lib/supabase';
import { sound } from '@/utils/audio';
import { copySchema } from '@/utils/copySchema';
import { haptics } from '@/utils/haptics';
import type { LanguageCode } from '@/types/game';
import type { SoundName } from '@/utils/sounds';
import Sheet from '@/woodcut/Sheet';
import Switch from '@/woodcut/Switch';

const SCHEMA_URL = 'https://github.com/AtaCanYmc/pocket-werewolf/blob/main/supabase/schema.sql';
/** The website is in Turkish at its root, and in the other languages one level below */
const guideUrl = (language: LanguageCode) =>
  `https://atacanymc.com.tr/pocket-werewolf/${language === 'tr' ? '' : `${language}/`}setup/`;
const SOUND_LABELS = {
  night: 'modals.soundNight', dawn: 'modals.soundDawn', call: 'modals.soundCall',
  death: 'modals.soundDeath', village: 'modals.soundVictory', wolves: 'modals.soundWolf'
} satisfies Partial<Record<SoundName, string>>;

export default function SettingsModal({ onClose }: { onClose: () => void }) {
  const { soundEnabled, toggleSound } = useGame();
  const { t, language, setLanguage, languages } = useTranslation();

  return (
    <Sheet title={t('modals.settingsTitle')} onClose={onClose}>
      <div className="woodcut-settings">
        <fieldset className="woodcut-choices">
          <legend>{t('modals.languageSelect')}</legend>
          {languages.map(l => (
            <button key={l.code} type="button" lang={l.code} aria-pressed={language === l.code} onClick={() => setLanguage(l.code)}>
              {l.name}
            </button>
          ))}
        </fieldset>
        <div>
          <div className="woodcut-register">
            <Switch title={t('modals.soundSectionTitle')} isOn={soundEnabled} onToggle={toggleSound} />
            <RoomSoundSwitch />
            <NarratorSwitch />
          </div>
          {soundEnabled && (
            <fieldset className="woodcut-choices">
              <legend>{t('modals.testSoundsLabel')}</legend>
              {Object.entries(SOUND_LABELS).map(([name, label]) => (
                <button
                  key={name}
                  type="button"
                  onClick={() => {
                    haptics.tap();
                    sound.play(name as SoundName);
                  }}
                >
                  {t(label)}
                </button>
              ))}
            </fieldset>
          )}
        </div>
        <Server />
      </div>
    </Sheet>
  );
}

/** For whoever hosts the game on a Supabase project of their own. Closed while the game has a server. */
function Server() {
  const { t, language } = useTranslation();
  const saved = getSupabaseCredentials();
  const [url, setUrl] = useState<string>(saved.url);
  const [key, setKey] = useState<string>(saved.key);
  const [testing, setTesting] = useState<boolean>(false);
  const [result, setResult] = useState<ServerCheck | null>(null);
  const [copied, setCopied] = useState<'schema' | 'link' | null>(null);

  const projectRef = parseProjectRef(url);
  const fields = [
    { id: 'project-url', label: 'modals.projectUrl', value: url, set: setUrl, placeholder: 'https://xyzcompany.supabase.co' },
    { id: 'anon-key', label: 'modals.anonKey', value: key, set: setKey, placeholder: 'sb_publishable_...' }
  ];

  const copy = async (what: 'schema' | 'link') => {
    haptics.tap();
    try {
      await (what === 'schema' ? copySchema() : navigator.clipboard.writeText(buildSetupShareUrl(url, key)));
      setCopied(what);
      setTimeout(() => setCopied(null), 2000);
    } catch {
      // The browser did not allow it
    }
  };

  const save = (e: FormEvent) => {
    e.preventDefault();
    saveSupabaseCredentials(url.trim(), key.trim());
  };

  const test = async () => {
    haptics.tap();
    setTesting(true);
    setResult(null);
    try {
      const answer = await checkServer(url, key);
      setResult(answer);
      if (!answer.problem) haptics.success();
    } finally {
      setTesting(false);
    }
  };

  return (
    <details className="woodcut-details" open={!saved.isConfigured}>
      <summary>{t('modals.serverTitle')}</summary>
      <p className={saved.isConfigured ? '' : 'woodcut-notice'}>
        <strong>{t(saved.isConfigured ? 'modals.serverNotNeeded' : 'modals.settingsMissing')}.</strong>{' '}
        {t(saved.isConfigured ? 'modals.serverWhy' : 'modals.settingsMissingSub')}
      </p>
      <p className="woodcut-links">
        <a href={guideUrl(language)} target="_blank" rel="noopener noreferrer">{t('modals.serverGuide')}</a>
      </p>
      <ul>
        {[1, 2, 3].map(step => <li key={step}>{t(`modals.setupStep${step}`)}</li>)}
      </ul>
      <form onSubmit={save} className="woodcut-form">
        {fields.map(({ id, label, value, set, placeholder }) => (
          <div key={id}>
            <label htmlFor={id}>{t(label)}</label>
            {/* Masked, so that nobody at the table reads it */}
            <input
              id={id}
              type="password"
              value={value}
              onChange={e => {
                set(e.target.value);
                setResult(null);
              }}
              placeholder={placeholder}
              autoComplete="off"
              spellCheck="false"
              className="woodcut-input"
            />
          </div>
        ))}
        <button type="button" className="woodcut-button" disabled={testing} onClick={test}>
          {t(testing ? 'modals.testingConnection' : 'modals.testConnection')}
        </button>
        {result && (
          <div role="status">
            {result.problem ? (
              <p className="woodcut-notice break-words">{t(`serverProblems.${result.problem}`)} {result.detail}</p>
            ) : (
              <p className="font-bold">{t('modals.testSuccess', { ms: result.latencyMs })}</p>
            )}
            {result.fixUrl && (
              <p className="woodcut-links">
                <a href={result.fixUrl} target="_blank" rel="noopener noreferrer">{t('modals.fixInDashboard')}</a>
              </p>
            )}
          </div>
        )}
        <button type="submit" className="woodcut-button" data-main>{t('modals.saveAndReload')}</button>
        {url.trim() && key.trim() && (
          <button type="button" className="woodcut-button" onClick={() => copy('link')}>
            {t(copied === 'link' ? 'modals.setupLinkCopied' : 'modals.copySetupLink')}
          </button>
        )}
      </form>
      <h3 className="woodcut-subtitle">{t('modals.sqlTitle')}</h3>
      <p>{t('modals.sqlSub')}</p>
      <button type="button" className="woodcut-button" onClick={() => copy('schema')}>
        {t(copied === 'schema' ? 'modals.sqlCopied' : 'modals.copySqlBtn')}
      </button>
      <div className="woodcut-links">
        <a href={`https://supabase.com/dashboard${projectRef ? `/project/${projectRef}/sql/new` : ''}`} target="_blank" rel="noopener noreferrer">
          {t('modals.openSqlEditor')}
        </a>
        <a href={SCHEMA_URL} target="_blank" rel="noopener noreferrer">{t('modals.viewOnGithub')}</a>
      </div>
    </details>
  );
}
