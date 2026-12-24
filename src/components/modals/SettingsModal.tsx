import React, { useState } from 'react';
import Modal from '@/components/common/Modal';
import { useTranslation } from '@/context/LanguageContext';
import { useTheme } from '@/context/ThemeContext';
import { useGame } from '@/context/GameContext';
import { X, Database, Key, Check, AlertCircle, RefreshCw, Globe, Sun, Moon, ExternalLink, FileCode, Volume2, VolumeX, Play, Loader2, Plug, Copy, Link2 } from 'lucide-react';
import { getSupabaseCredentials, saveSupabaseCredentials, testSupabaseConnection, SupabaseTestResult, parseProjectRef, buildSetupShareUrl } from '@/lib/supabase';
import { copySchema } from '@/utils/copySchema';
import { sound } from '@/utils/audio';
import NarratorSwitch from '@/components/common/NarratorSwitch';
import RoomSoundSwitch from '@/components/common/RoomSoundSwitch';
import { haptics } from '@/utils/haptics';

interface SettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export default function SettingsModal({ isOpen, onClose }: SettingsModalProps) {
  const currentCreds = getSupabaseCredentials();
  const { soundEnabled, toggleSound } = useGame();
  const { t, language, setLanguage, languages } = useTranslation();
  const { theme, setTheme } = useTheme();
  const [url, setUrl] = useState<string>(currentCreds.url);
  const [key, setKey] = useState<string>(currentCreds.key);
  const [testing, setTesting] = useState<boolean>(false);
  const [testResult, setTestResult] = useState<SupabaseTestResult | null>(null);
  const [sqlCopied, setSqlCopied] = useState<boolean>(false);
  const [setupLinkCopied, setSetupLinkCopied] = useState<boolean>(false);

  if (!isOpen) return null;

  const projectRef = parseProjectRef(url);
  const sqlEditorUrl = projectRef
    ? `https://supabase.com/dashboard/project/${projectRef}/sql/new`
    : 'https://supabase.com/dashboard';

  const handleCopySql = async () => {
    haptics.tap();
    try {
      await copySchema();
      setSqlCopied(true);
      setTimeout(() => setSqlCopied(false), 2000);
    } catch {
      // Clipboard fallback ignored
    }
  };

  const handleCopySetupLink = async () => {
    if (!url.trim() || !key.trim()) return;
    haptics.tap();
    try {
      await navigator.clipboard.writeText(buildSetupShareUrl(url, key));
      setSetupLinkCopied(true);
      setTimeout(() => setSetupLinkCopied(false), 2000);
    } catch {
      // Clipboard fallback ignored
    }
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    saveSupabaseCredentials(url.trim(), key.trim());
  };

  const handleTestConnection = async () => {
    if (testing) return;
    haptics.tap();
    setTesting(true);
    setTestResult(null);
    try {
      const res = await testSupabaseConnection(url, key);
      setTestResult(res);
      if (res.ok) haptics.success();
    } finally {
      setTesting(false);
    }
  };

  const githubSchemaUrl = 'https://github.com/AtaCanYmc/pocket-werewolf/blob/main/supabase/schema.sql';

  return (
    <Modal label={t('modals.settingsTitle')} onClose={onClose}>
      <div className="bg-surface border border-surface-border rounded-2xl w-full max-w-lg shadow-2xl overflow-hidden flex flex-col max-h-[92dvh]">
        {/* Modal Header */}
        <div className="flex items-center justify-between px-4 sm:px-6 py-3 sm:py-4 border-b border-surface-border bg-surface-light">
          <div className="flex items-center gap-2">
            <Database className="w-5 h-5 text-rose-700 dark:text-rose-400" />
            <h2 className="font-gothic font-bold text-base sm:text-lg text-slate-900 dark:text-slate-100">{t('modals.settingsTitle')}</h2>
          </div>
          <button
            onClick={onClose}
            aria-label={t('modals.close')}
            className="p-1.5 rounded-lg text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-200 dark:hover:bg-slate-800 transition-colors active:scale-95"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Modal Content */}
        <div className="p-4 sm:p-6 overflow-y-auto space-y-5">
          {/* Theme Selection */}
          <div className="bg-surface-light border border-slate-300 dark:border-slate-800 rounded-xl p-4 space-y-2">
            <div className="flex items-center gap-2 text-xs font-semibold text-slate-700 dark:text-slate-300">
              {theme === 'dark' ? <Moon className="w-4 h-4 text-indigo-700 dark:text-indigo-400" /> : <Sun className="w-4 h-4 text-amber-700 dark:text-amber-500" />}
              <span>{t('header.themeToggle')}</span>
            </div>
            <div className="grid grid-cols-2 gap-2 pt-1">
              <button
                type="button"
                onClick={() => setTheme('dark')}
                aria-pressed={theme === 'dark'}
                className={`p-2.5 rounded-xl text-xs font-semibold flex items-center justify-center gap-2 transition-all border ${
                  theme === 'dark'
                    ? 'bg-blood/10 dark:bg-blood/20 border-blood text-rose-700 dark:text-rose-400 shadow-blood-glow'
                    : 'bg-surface border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-800'
                }`}
              >
                <Moon className="w-4 h-4 text-indigo-700 dark:text-indigo-400" />
                <span>{t('header.darkMode')}</span>
              </button>
              <button
                type="button"
                onClick={() => setTheme('light')}
                aria-pressed={theme === 'light'}
                className={`p-2.5 rounded-xl text-xs font-semibold flex items-center justify-center gap-2 transition-all border ${
                  theme === 'light'
                    ? 'bg-blood/10 dark:bg-blood/20 border-blood text-rose-700 dark:text-rose-400 shadow-blood-glow'
                    : 'bg-surface border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-800'
                }`}
              >
                <Sun className="w-4 h-4 text-amber-700 dark:text-amber-500" />
                <span>{t('header.lightMode')}</span>
              </button>
            </div>
          </div>

          {/* Sound & Web Audio Settings */}
          <div className="bg-surface-light border border-slate-300 dark:border-slate-800 rounded-xl p-4 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-xs font-semibold text-slate-700 dark:text-slate-300">
                {soundEnabled ? <Volume2 className="w-4 h-4 text-emerald-700 dark:text-emerald-400" /> : <VolumeX className="w-4 h-4 text-rose-700 dark:text-rose-400" />}
                <span>{t('modals.soundSectionTitle')}</span>
              </div>
              <button
                type="button"
                onClick={toggleSound}
                className={`px-3 py-1 rounded-lg text-xs font-semibold border transition-all ${
                  soundEnabled
                    ? 'bg-emerald-100 dark:bg-emerald-950/40 border-emerald-500/30 text-emerald-800 dark:text-emerald-300'
                    : 'bg-rose-100 dark:bg-rose-950/40 border-rose-500/30 text-rose-800 dark:text-rose-300'
                }`}
              >
                {soundEnabled ? t('header.soundOn') : t('header.soundOff')}
              </button>
            </div>

            {/* Interactive Audio FX Preview Buttons */}
            {soundEnabled && (
              <div className="space-y-1.5 pt-1">
                <span className="text-[10px] font-mono text-slate-600 dark:text-slate-400 block uppercase">{t('modals.testSoundsLabel')}</span>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      haptics.impact();
                      sound.playWolfHowl();
                    }}
                    className="p-1.5 rounded-lg bg-surface border border-surface-border hover:border-slate-500 text-[11px] text-slate-700 dark:text-slate-300 flex items-center justify-center gap-1 active:scale-95 transition-all"
                  >
                    <Play className="w-3 h-3 text-rose-700 dark:text-rose-400" />
                    <span>{t('modals.soundWolf')}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      haptics.tap();
                      sound.playNightFall();
                    }}
                    className="p-1.5 rounded-lg bg-surface border border-surface-border hover:border-slate-500 text-[11px] text-slate-700 dark:text-slate-300 flex items-center justify-center gap-1 active:scale-95 transition-all"
                  >
                    <Play className="w-3 h-3 text-indigo-700 dark:text-indigo-400" />
                    <span>{t('modals.soundNight')}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      haptics.tap();
                      sound.playMorningBell();
                    }}
                    className="p-1.5 rounded-lg bg-surface border border-surface-border hover:border-slate-500 text-[11px] text-slate-700 dark:text-slate-300 flex items-center justify-center gap-1 active:scale-95 transition-all"
                  >
                    <Play className="w-3 h-3 text-amber-700 dark:text-amber-400" />
                    <span>{t('modals.soundDawn')}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      haptics.impact();
                      sound.playVictory();
                    }}
                    className="p-1.5 rounded-lg bg-surface border border-surface-border hover:border-slate-500 text-[11px] text-slate-700 dark:text-slate-300 flex items-center justify-center gap-1 active:scale-95 transition-all"
                  >
                    <Play className="w-3 h-3 text-emerald-700 dark:text-emerald-400" />
                    <span>{t('modals.soundVictory')}</span>
                  </button>
                </div>
              </div>
            )}
          </div>

          <RoomSoundSwitch />
          <NarratorSwitch />

          {/* Language Selection */}
          <div className="bg-surface-light border border-slate-300 dark:border-slate-800 rounded-xl p-4 space-y-2">
            <div className="flex items-center gap-2 text-xs font-semibold text-slate-700 dark:text-slate-300">
              <Globe className="w-4 h-4 text-indigo-700 dark:text-indigo-400" />
              <span>{t('modals.languageSelect')}</span>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-1">
              {languages.map((l) => (
                <button
                  key={l.code}
                  type="button"
                  onClick={() => setLanguage(l.code)}
                  aria-pressed={language === l.code}
                  className={`p-2 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 transition-all border ${
                    language === l.code
                      ? 'bg-blood/10 dark:bg-blood/20 border-blood text-rose-700 dark:text-rose-400 shadow-blood-glow'
                      : 'bg-surface border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-800'
                  }`}
                >
                  <span className="text-base">{l.flag}</span>
                  <span>{l.name}</span>
                </button>
              ))}
            </div>
          </div>

          {/* Connection Status */}
          <div
            className={`p-4 rounded-xl border flex items-start gap-3 ${
              currentCreds.isConfigured
                ? 'bg-emerald-50 dark:bg-emerald-950/30 border-emerald-300 dark:border-emerald-500/40 text-emerald-800 dark:text-emerald-300'
                : 'bg-amber-50 dark:bg-amber-950/30 border-amber-300 dark:border-amber-500/40 text-amber-800 dark:text-amber-300'
            }`}
          >
            {currentCreds.isConfigured ? (
              <Check className="w-5 h-5 flex-shrink-0 mt-0.5 text-emerald-500 dark:text-emerald-400" />
            ) : (
              <AlertCircle className="w-5 h-5 flex-shrink-0 mt-0.5 text-amber-500 dark:text-amber-400" />
            )}
            <div>
              <p className="font-semibold text-sm">
                {currentCreds.isConfigured ? t('modals.settingsConfigured') : t('modals.settingsMissing')}
              </p>
              <p className="text-xs opacity-90 mt-1 leading-relaxed">
                {currentCreds.isConfigured
                  ? t('modals.settingsConfiguredSub')
                  : t('modals.settingsMissingSub')}
              </p>
            </div>
          </div>

          {/* Credentials Form (Always strictly masked password inputs) */}
          <form onSubmit={handleSave} className="space-y-4">
            {/* Compact 3-Step Setup Strip */}
            <div className="grid grid-cols-3 gap-1.5 text-[10px] font-mono">
              <div className="px-2 py-1.5 rounded-lg bg-surface-light border border-surface-border text-slate-700 dark:text-slate-300 truncate">
                {t('modals.setupStep1')}
              </div>
              <div className="px-2 py-1.5 rounded-lg bg-surface-light border border-surface-border text-slate-700 dark:text-slate-300 truncate">
                {t('modals.setupStep2')}
              </div>
              <div className="px-2 py-1.5 rounded-lg bg-surface-light border border-surface-border text-slate-700 dark:text-slate-300 truncate">
                {t('modals.setupStep3')}
              </div>
            </div>
            {/* Supabase Project URL (Strictly Masked) */}
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1.5 flex items-center gap-1.5">
                <Database className="w-3.5 h-3.5 text-indigo-500 dark:text-indigo-400" />
                <span>{t('modals.projectUrl')}</span>
              </label>
              <input
                type="password"
                value={url}
                aria-label={t('modals.projectUrl')}
                onChange={(e) => {
                  setUrl(e.target.value);
                  if (testResult) setTestResult(null);
                }}
                placeholder="https://xyzcompany.supabase.co"
                autoComplete="off"
                spellCheck="false"
                className="w-full py-2.5 px-3 rounded-xl bg-surface border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 text-xs font-mono focus:outline-none focus:border-blood"
              />
            </div>

            {/* Supabase Anon Key (Strictly Masked) */}
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1.5 flex items-center gap-1.5">
                <Key className="w-3.5 h-3.5 text-amber-500 dark:text-amber-400" />
                <span>{t('modals.anonKey')}</span>
              </label>
              <input
                type="password"
                value={key}
                aria-label={t('modals.anonKey')}
                onChange={(e) => {
                  setKey(e.target.value);
                  if (testResult) setTestResult(null);
                }}
                placeholder="eyJhbGciOiJIUzI1NiIsInR5cCI6..."
                autoComplete="off"
                spellCheck="false"
                className="w-full py-2.5 px-3 rounded-xl bg-surface border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 text-xs font-mono focus:outline-none focus:border-blood"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <button
                type="button"
                onClick={handleTestConnection}
                disabled={testing}
                className="w-full py-3 rounded-xl bg-surface border border-slate-300 dark:border-slate-700 hover:border-indigo-500/60 text-slate-800 dark:text-slate-200 font-gothic font-bold text-xs uppercase tracking-wider transition-all flex items-center justify-center gap-2 active:scale-95 disabled:opacity-50"
              >
                {testing ? <Loader2 className="w-4 h-4 animate-spin" /> : <Plug className="w-4 h-4 text-indigo-700 dark:text-indigo-400" />}
                <span>{testing ? t('modals.testingConnection') : t('modals.testConnection')}</span>
              </button>

              <button
                type="submit"
                className="w-full py-3 rounded-xl bg-blood hover:bg-blood-hover text-white font-gothic font-bold text-xs uppercase tracking-wider transition-all shadow-blood-glow flex items-center justify-center gap-2 active:scale-95"
              >
                <RefreshCw className="w-4 h-4" />
                <span>{t('modals.saveAndReload')}</span>
              </button>
            </div>

            {testResult && (
              <div
                className={`p-2.5 rounded-xl border text-xs flex items-center gap-2 ${
                  testResult.ok
                    ? 'bg-emerald-50 dark:bg-emerald-950/30 border-emerald-500/30 text-emerald-800 dark:text-emerald-300'
                    : testResult.schemaMissing || testResult.anonymousSignInOff
                    ? 'bg-amber-50 dark:bg-amber-950/30 border-amber-500/30 text-amber-800 dark:text-amber-300'
                    : 'bg-rose-50 dark:bg-rose-950/30 border-rose-500/30 text-rose-800 dark:text-rose-300'
                }`}
              >
                {testResult.ok ? (
                  <>
                    <Check className="w-4 h-4 text-emerald-700 dark:text-emerald-400 flex-shrink-0" />
                    <span>{t('modals.testSuccess', { ms: testResult.latencyMs })}</span>
                  </>
                ) : testResult.schemaMissing || testResult.anonymousSignInOff ? (
                  <>
                    <AlertCircle className="w-4 h-4 text-amber-700 dark:text-amber-400 flex-shrink-0" />
                    <span>{t(testResult.schemaMissing ? 'modals.testSchemaMissing' : 'modals.testAnonymousOff')}</span>
                  </>
                ) : (
                  <>
                    <AlertCircle className="w-4 h-4 text-rose-700 dark:text-rose-400 flex-shrink-0" />
                    <span className="truncate">{testResult.error || t('modals.testFailed')}</span>
                  </>
                )}
              </div>
            )}

            {url.trim() && key.trim() && (
              <button
                type="button"
                onClick={handleCopySetupLink}
                className="w-full py-2.5 px-3 rounded-xl bg-surface-light border border-surface-border hover:border-indigo-500/50 text-slate-800 dark:text-slate-200 text-xs font-medium flex items-center justify-center gap-2 transition-colors"
              >
                {setupLinkCopied ? <Check className="w-3.5 h-3.5 text-emerald-700 dark:text-emerald-400" /> : <Link2 className="w-3.5 h-3.5 text-indigo-700 dark:text-indigo-400" />}
                <span>{setupLinkCopied ? t('modals.setupLinkCopied') : t('modals.copySetupLink')}</span>
              </button>
            )}
          </form>

          {/* Database Schema Quick Setup */}
          <div className="bg-surface-light border border-slate-300 dark:border-slate-800 rounded-xl p-4 space-y-2.5">
            <div className="flex items-center gap-2 text-xs font-semibold text-slate-700 dark:text-slate-300">
              <FileCode className="w-4 h-4 text-indigo-700 dark:text-indigo-400" />
              <span>{t('modals.sqlTitle')}</span>
            </div>
            <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
              {t('modals.sqlSub')}
            </p>
            <div className="pt-1 flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleCopySql}
                className="px-3 py-1.5 rounded-lg bg-surface border border-surface-border hover:border-indigo-500/50 text-xs font-semibold text-slate-800 dark:text-slate-200 inline-flex items-center gap-1.5 transition-colors"
              >
                {sqlCopied ? <Check className="w-3.5 h-3.5 text-emerald-700 dark:text-emerald-400" /> : <Copy className="w-3.5 h-3.5 text-indigo-700 dark:text-indigo-400" />}
                <span>{sqlCopied ? t('modals.sqlCopied') : t('modals.copySqlBtn')}</span>
              </button>
              <a
                href={sqlEditorUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="px-3 py-1.5 rounded-lg bg-surface border border-surface-border hover:border-blood/50 text-xs font-semibold text-rose-700 dark:text-rose-400 inline-flex items-center gap-1.5 transition-colors"
              >
                <span>{t('modals.openSqlEditor')}</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
              <a
                href={githubSchemaUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-xs text-slate-600 dark:text-slate-400 hover:underline font-medium ml-auto"
              >
                <span>{t('modals.viewOnGithub')}</span>
                <ExternalLink className="w-3 h-3" />
              </a>
            </div>
          </div>
        </div>

        {/* Modal Footer */}
        <div className="px-6 py-3 border-t border-surface-border bg-surface-light flex justify-end">
          <button
            onClick={onClose}
            className="px-4 py-2 rounded-xl bg-surface border border-slate-300 dark:border-slate-700 hover:bg-slate-200 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-200 text-xs font-semibold transition-colors"
          >
            {t('modals.close')}
          </button>
        </div>
      </div>
    </Modal>
  );
}
