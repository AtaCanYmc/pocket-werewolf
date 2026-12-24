import React, { useState, useEffect } from 'react';
import { useGame } from '@/context/GameContext';
import { useTranslation } from '@/context/LanguageContext';
import { Play, Plus, ArrowRight, Sparkles, Users, Lock, Loader2, BookOpen, Download, Database, Copy, Check, ExternalLink, Settings, GraduationCap } from 'lucide-react';
import { AVATARS } from '@/utils/session';
import { checkAdminPasswordRequired } from '@/services/gameEngine';
import { haptics } from '@/utils/haptics';
import { formatErrorMessage, needsRoomPassword, translateError } from '@/utils/errors';
import { ROLES } from '@/config/roles';
import { playerStats } from '@/utils/playerStats';
import StatsModal from '@/components/modals/StatsModal';
import { parseProjectRef } from '@/lib/supabase';
import schemaSql from '../../supabase/schema.sql?raw';

interface HomeProps {
  onOpenSettings: () => void;
  onOpenGuide?: () => void;
  onOpenPwaGuide?: () => void;
}

const ROLE_LIST = Object.values(ROLES);
const VILLAGE_ROLES = ROLE_LIST.filter((role) => role.team === 'good');
const PACK_ROLES = ROLE_LIST.filter((role) => role.team === 'evil');
const SOLO_ROLES = ROLE_LIST.filter((role) => role.team === 'neutral');

export default function Home({ onOpenSettings, onOpenGuide, onOpenPwaGuide }: HomeProps) {
  const { profile, updateProfile, createRoom, startPractice, joinRoom, credentials, loading, error } = useGame();
  const { t } = useTranslation();
  const initialJoinCode = new URLSearchParams(window.location.search).get('code')?.toUpperCase() ?? '';
  const [name, setName] = useState<string>(profile.name);
  const [avatar, setAvatar] = useState<string>(profile.avatar);
  const [joinCode, setJoinCode] = useState<string>(initialJoinCode);
  // Set once the database has asked for a password for this code
  const [passwordNotice, setPasswordNotice] = useState<string | null>(null);
  const [roomPassword, setRoomPassword] = useState<string>('');
  const [activeTab, setActiveTab] = useState<'create' | 'join'>(initialJoinCode ? 'join' : 'create');
  const [showAvatarPicker, setShowAvatarPicker] = useState<boolean>(false);
  const stats = playerStats.use();
  const [showStats, setShowStats] = useState<boolean>(false);
  const [sqlCopied, setSqlCopied] = useState<boolean>(false);

  const projectRef = parseProjectRef(credentials.url);
  const sqlEditorUrl = projectRef
    ? `https://supabase.com/dashboard/project/${projectRef}/sql/new`
    : 'https://supabase.com/dashboard';

  const handleCopySql = async () => {
    haptics.tap();
    try {
      await navigator.clipboard.writeText(schemaSql);
      setSqlCopied(true);
      setTimeout(() => setSqlCopied(false), 2000);
    } catch {
      // Clipboard fallback ignored
    }
  };

  // Dynamic Supabase / Env Admin Password Check
  const [requiresAdminPassword, setRequiresAdminPassword] = useState<boolean>(false);
  const [adminPasswordInput, setAdminPasswordInput] = useState<string>(() => sessionStorage.getItem('PW_ADMIN_PASSWORD') || '');
  const [adminPasswordError, setAdminPasswordError] = useState<string | null>(null);

  useEffect(() => {
    let isMounted = true;
    checkAdminPasswordRequired().then((required) => {
      if (isMounted) setRequiresAdminPassword(required);
    });
    return () => {
      isMounted = false;
    };
  }, [credentials]);

  const handleSaveProfile = () => {
    updateProfile(name, avatar);
  };

  const openRoom = async (open: (adminPassword: string) => Promise<unknown>) => {
    haptics.tap();
    if (!credentials.isConfigured) {
      onOpenSettings();
      return;
    }

    if (requiresAdminPassword && !adminPasswordInput.trim()) {
      setAdminPasswordError(t('home.adminPasswordError'));
      return;
    }

    updateProfile(name, avatar);
    try {
      await open(adminPasswordInput.trim());
      if (requiresAdminPassword) {
        sessionStorage.setItem('PW_ADMIN_PASSWORD', adminPasswordInput.trim());
      }
      setAdminPasswordError(null);
      haptics.success();
    } catch (err: unknown) {
      if (err instanceof Error && err.message.toLowerCase().includes('admin password')) {
        setAdminPasswordError(t('home.adminPasswordError'));
      }
    }
  };

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    openRoom((adminPassword) => createRoom(null, undefined, adminPassword));
  };

  const handleJoin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!joinCode.trim()) return;
    haptics.tap();
    if (!credentials.isConfigured) {
      onOpenSettings();
      return;
    }
    updateProfile(name, avatar);
    try {
      await joinRoom(joinCode, roomPassword);
      haptics.success();
    } catch (err: unknown) {
      if (needsRoomPassword(err)) {
        setPasswordNotice(translateError(formatErrorMessage(err), t));
        setRoomPassword('');
      }
    }
  };

  const matchSteps = [
    { title: t('landing.step1Title'), desc: t('landing.step1Desc') },
    { title: t('landing.step2Title'), desc: t('landing.step2Desc') },
    { title: t('landing.step3Title'), desc: t('landing.step3Desc') },
    { title: t('landing.step4Title'), desc: t('landing.step4Desc') },
  ];

  return (
    <div className="max-w-5xl w-full mx-auto py-1 sm:py-4 space-y-12 sm:space-y-20 animate-fade-in pb-16">
      {/* Hero: key art beside the play console */}
      <section className="grid grid-cols-1 lg:grid-cols-[minmax(0,1.25fr)_minmax(0,0.9fr)] gap-4 lg:gap-5">
        <div className="relative isolate min-h-[360px] sm:min-h-[460px] lg:min-h-[500px] rounded-2xl overflow-hidden bg-[#090d16] flex flex-col justify-end">
          <img
            src={ROLES.Werewolf.image}
            alt=""
            fetchPriority="high"
            className="absolute inset-0 -z-10 w-full h-full object-cover object-[50%_30%] scale-110"
          />
          <div className="absolute inset-0 -z-10 bg-gradient-to-t from-[#090d16] via-[#090d16]/70 via-35% to-transparent to-75%" />
          <div className="p-5 sm:p-8 space-y-2 sm:space-y-3">
            <h1 className="font-gothic text-[1.9rem] sm:text-[2.75rem] font-black text-white tracking-tight leading-[1.02] text-balance">
              {t('app.title')}
            </h1>
            <p className="text-sm sm:text-lg text-slate-200 max-w-[46ch] leading-relaxed">
              {t('landing.heroLead')}
            </p>
            <p className="text-xs sm:text-sm text-slate-300">
              {t('landing.heroFacts')}
            </p>
          </div>
        </div>

        {/* Right: Interactive Play Console */}
        <div className="space-y-3.5 min-w-0 self-center">
          {!credentials.isConfigured && (
            <button
              type="button"
              onClick={() => {
                haptics.tap();
                onOpenSettings();
              }}
              className="w-full p-3 rounded-xl bg-amber-50 dark:bg-amber-950/20 border border-amber-500/30 text-amber-700 dark:text-amber-300 text-left text-xs flex items-center justify-between cursor-pointer hover:bg-amber-100 dark:hover:bg-amber-950/30 transition-colors"
            >
              <div className="flex items-center gap-2 min-w-0">
                <Sparkles className="w-4 h-4 text-amber-700 dark:text-amber-400 flex-shrink-0" />
                <span className="truncate">{t('home.supabaseWarning')}</span>
              </div>
              <span className="font-semibold underline text-[11px] flex-shrink-0 ml-2">{t('home.setupBtn')}</span>
            </button>
          )}

          {error && (
            <button
              type="button"
              onClick={() => {
                haptics.tap();
                onOpenSettings();
              }}
              className="w-full p-3 rounded-xl bg-rose-50 dark:bg-rose-950/20 border border-rose-500/30 text-rose-700 dark:text-rose-300 text-xs text-center flex flex-col items-center justify-center gap-1 cursor-pointer hover:bg-rose-100 dark:hover:bg-rose-950/30 transition-colors"
            >
              <span className="font-medium">⚠️ {error}</span>
              <span className="text-[11px] text-rose-700 dark:text-rose-400 font-semibold underline">
                {t('home.setupBtn')}
              </span>
            </button>
          )}

          <div className="bg-surface border border-surface-border rounded-2xl p-4 sm:p-5 space-y-4">
            {/* Player Profile Row */}
            <div className="space-y-2.5 pb-4 border-b border-surface-border">
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => {
                    haptics.tap();
                    setShowAvatarPicker(!showAvatarPicker);
                  }}
                  title={t('home.changeAvatar')}
                  aria-label={t('home.changeAvatar')}
                  className="w-12 h-12 rounded-xl bg-surface-light border border-surface-border hover:border-slate-500 flex items-center justify-center text-2xl transition-colors flex-shrink-0"
                >
                  {avatar}
                </button>

                <div className="flex-1 min-w-0">
                  <label htmlFor="player-name" className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    {t('home.playerName')}
                  </label>
                  <input
                    id="player-name"
                    type="text"
                    value={name}
                    maxLength={20}
                    onChange={(e) => setName(e.target.value)}
                    onBlur={handleSaveProfile}
                    placeholder={t('home.enterName')}
                    className="w-full px-3 py-2 rounded-xl bg-surface-light border border-surface-border text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 text-sm font-semibold focus:outline-none focus:border-slate-500"
                  />
                </div>
              </div>

              <button
                type="button"
                onClick={() => {
                  haptics.tap();
                  setShowStats(true);
                }}
                className="touch-target w-full px-3 rounded-xl flex items-center justify-between gap-2 text-xs text-slate-700 dark:text-slate-300 bg-surface-light border border-surface-border hover:border-slate-500 transition-colors"
              >
                <span className="font-semibold">🏆 {t('stats.title')}</span>
                <span className="text-slate-600 dark:text-slate-400">
                  {stats.played > 0 ? t('stats.line', { played: stats.played, won: stats.won }) : t('stats.none')}
                </span>
              </button>
              {showStats && <StatsModal onClose={() => setShowStats(false)} />}

              {showAvatarPicker && (
                <div className="p-2.5 bg-surface-light rounded-xl border border-surface-border grid grid-cols-6 gap-1.5 animate-fade-in">
                  {AVATARS.map((av) => (
                    <button
                      key={av}
                      type="button"
                      onClick={() => {
                        haptics.tap();
                        setAvatar(av);
                        setShowAvatarPicker(false);
                        updateProfile(name, av);
                      }}
                      className={`w-9 h-9 rounded-xl flex items-center justify-center text-xl transition-colors ${
                        avatar === av ? 'bg-blood/20 border border-blood/50' : 'hover:bg-slate-200 dark:hover:bg-slate-800'
                      }`}
                    >
                      {av}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Create / Join Tabs */}
            <div className="grid grid-cols-2 gap-1.5 bg-surface-light p-1 rounded-xl border border-surface-border">
              <button
                type="button"
                onClick={() => {
                  haptics.tap();
                  setActiveTab('create');
                }}
                className={`py-2.5 rounded-lg text-xs font-semibold font-gothic tracking-wider uppercase transition-colors flex items-center justify-center gap-1.5 whitespace-nowrap ${
                  activeTab === 'create'
                    ? 'bg-blood text-white'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
                }`}
              >
                <Plus className="w-3.5 h-3.5" />
                <span>{t('home.createTab')}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  haptics.tap();
                  setActiveTab('join');
                }}
                className={`py-2.5 rounded-lg text-xs font-semibold font-gothic tracking-wider uppercase transition-colors flex items-center justify-center gap-1.5 whitespace-nowrap ${
                  activeTab === 'join'
                    ? 'bg-indigo-600 text-white'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
                }`}
              >
                <Users className="w-3.5 h-3.5" />
                <span>{t('home.joinTab')}</span>
              </button>
            </div>

            {activeTab === 'create' ? (
              <form onSubmit={handleCreate} className="space-y-3">
                <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed text-center px-1">
                  {t('home.createSubtitle')}
                </p>

                {requiresAdminPassword && (
                  <div className="space-y-1.5 text-left animate-slide-up">
                    <label htmlFor="admin-password" className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
                      <Lock className="w-3.5 h-3.5 text-amber-700 dark:text-amber-500" />
                      <span>{t('home.adminPasswordLabel')}</span>
                    </label>
                    <input
                      id="admin-password"
                      type="password"
                      value={adminPasswordInput}
                      onChange={(e) => {
                        setAdminPasswordInput(e.target.value);
                        if (adminPasswordError) setAdminPasswordError(null);
                      }}
                      placeholder={t('home.adminPasswordPlaceholder')}
                      autoComplete="current-password"
                      className="w-full px-3.5 py-2 rounded-xl bg-surface-light border border-surface-border text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 text-sm focus:outline-none focus:border-slate-500 font-mono"
                    />
                    {adminPasswordError && (
                      <p className="text-xs text-rose-500 dark:text-rose-400 font-medium">
                        ⚠️ {adminPasswordError}
                      </p>
                    )}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full py-3.5 rounded-xl bg-blood hover:bg-blood-hover disabled:opacity-40 text-white font-gothic font-bold text-sm tracking-wider uppercase transition-colors flex items-center justify-center gap-2 whitespace-nowrap"
                >
                  {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Play className="w-4 h-4 fill-white" />}
                  <span>{loading ? t('home.creatingBtn') : t('home.createBtn')}</span>
                </button>

                <button
                  type="button"
                  disabled={loading}
                  onClick={() => openRoom(startPractice)}
                  className="touch-target w-full p-3 rounded-xl bg-surface-light border border-surface-border hover:border-indigo-500/60 disabled:opacity-40 text-left flex items-center gap-3 transition-colors"
                >
                  <GraduationCap className="w-5 h-5 flex-shrink-0 text-indigo-700 dark:text-indigo-400" aria-hidden="true" />
                  <span className="min-w-0">
                    <span className="block text-sm font-semibold text-slate-900 dark:text-slate-100">{t('tutorial.startBtn')}</span>
                    <span className="block text-xs text-slate-600 dark:text-slate-400">{t('tutorial.startDesc')}</span>
                  </span>
                </button>
              </form>
            ) : (
              <form onSubmit={handleJoin} className="space-y-3">
                <div>
                  <label htmlFor="room-code" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1.5 text-center">
                    {t('home.joinSubtitle')}
                  </label>
                  <input
                    id="room-code"
                    type="text"
                    value={joinCode}
                    onChange={(e) => {
                      setJoinCode(e.target.value.toUpperCase());
                      setPasswordNotice(null);
                      setRoomPassword('');
                    }}
                    placeholder={t('home.codePlaceholder')}
                    maxLength={8}
                    autoCapitalize="characters"
                    autoCorrect="off"
                    spellCheck="false"
                    className="w-full py-3 px-4 text-center font-mono font-black text-xl sm:text-2xl tracking-widest uppercase rounded-xl bg-surface-light border border-surface-border text-rose-700 dark:text-rose-400 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:border-slate-500"
                  />
                </div>
                {passwordNotice && (
                  <div className="space-y-1.5 animate-slide-up">
                    <label htmlFor="room-password" className="flex items-center gap-1.5 text-xs font-semibold text-slate-700 dark:text-slate-300">
                      <Lock className="w-3.5 h-3.5 text-amber-700 dark:text-amber-500" aria-hidden="true" />
                      {t('roomPassword.title')}
                    </label>
                    <input
                      id="room-password"
                      type="password"
                      autoFocus
                      value={roomPassword}
                      onChange={(e) => setRoomPassword(e.target.value)}
                      maxLength={50}
                      autoComplete="off"
                      aria-describedby="room-password-notice"
                      className="touch-target w-full px-3.5 rounded-xl bg-surface-light border border-surface-border text-slate-900 dark:text-slate-100 text-sm focus:outline-none focus:border-slate-500"
                    />
                    <p id="room-password-notice" role="alert" className="text-xs text-rose-700 dark:text-rose-400 font-medium">
                      {passwordNotice}
                    </p>
                  </div>
                )}
                <button
                  type="submit"
                  disabled={loading || !joinCode.trim() || (passwordNotice !== null && !roomPassword.trim())}
                  className="w-full py-3.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-40 text-white font-gothic font-bold text-sm tracking-wider uppercase transition-colors flex items-center justify-center gap-2 whitespace-nowrap"
                >
                  {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : null}
                  <span>{loading ? t('home.joiningBtn') : t('home.joinBtn')}</span>
                  {!loading && <ArrowRight className="w-4 h-4" />}
                </button>
              </form>
            )}
          </div>
        </div>
      </section>

      {/* Roles, grouped by side */}
      <section className="space-y-6 sm:space-y-8">
        <h2 className="font-gothic text-2xl sm:text-3xl font-bold text-slate-900 dark:text-slate-100">
          {t('landing.rolesTitle')}
        </h2>
        {[
          { id: 'village', roles: VILLAGE_ROLES, title: t('landing.villageTitle'), desc: t('landing.villageDesc'), tone: 'text-village-dark dark:text-village-light' },
          { id: 'pack', roles: PACK_ROLES, title: t('landing.packTitle'), desc: t('landing.packDesc'), tone: 'text-wolf-dark dark:text-wolf-light' },
          { id: 'solo', roles: SOLO_ROLES, title: t('landing.soloTitle'), desc: t('landing.soloDesc'), tone: 'text-amber-800 dark:text-amber-400' },
        ].map((side) => (
          <div key={side.id} className="space-y-3 sm:space-y-4">
            <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
              <h3 className={`font-gothic text-lg sm:text-xl font-bold ${side.tone}`}>{side.title}</h3>
              <p className="text-sm text-slate-600 dark:text-slate-400">{side.desc}</p>
            </div>
            <ul className="grid grid-cols-1 sm:grid-cols-3 lg:grid-cols-5 gap-4 sm:gap-x-4 sm:gap-y-6">
              {side.roles.map((role) => (
                <li key={role.id} className="flex sm:block gap-3 min-w-0">
                  <img
                    src={role.image}
                    alt=""
                    loading="lazy"
                    width={1024}
                    height={1024}
                    className="w-20 h-20 sm:w-full sm:h-auto sm:aspect-[4/5] object-cover rounded-xl flex-shrink-0"
                  />
                  <div className="min-w-0 sm:pt-3">
                    <h4 className="font-gothic text-base font-bold text-slate-900 dark:text-slate-100">
                      {t(`roles.${role.id}.name`)}
                    </h4>
                    <p className="text-[13px] text-slate-600 dark:text-slate-400 leading-snug mt-0.5">
                      {t(`roles.${role.id}.desc`)}
                    </p>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </section>

      {/* Match flow */}
      <section className="space-y-5">
        <h2 className="font-gothic text-2xl sm:text-3xl font-bold text-slate-900 dark:text-slate-100">
          {t('landing.flowTitle')}
        </h2>
        <ol className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-x-6 gap-y-5">
          {matchSteps.map((step, idx) => (
            <li key={step.title} className="border-t-2 border-blood pt-3 space-y-1.5">
              <h3 className="font-gothic text-base font-bold text-slate-900 dark:text-slate-100">
                {idx + 1}. {step.title}
              </h3>
              <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                {step.desc}
              </p>
            </li>
          ))}
        </ol>
      </section>

      {/* Bring your own Supabase project */}
      <section className="rounded-2xl bg-surface border border-surface-border p-4 sm:p-6 space-y-4">
        <div className="flex items-start gap-3">
          <Database className="w-5 h-5 mt-1 text-rose-700 dark:text-rose-400 flex-shrink-0" />
          <div className="min-w-0 space-y-1">
            <h2 className="font-gothic text-lg sm:text-xl font-bold text-slate-900 dark:text-slate-100">
              {t('landing.hostTitle')}
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-400">{t('landing.hostDesc')}</p>
            {credentials.isConfigured && (
              <p className="text-sm text-village-dark dark:text-village-light">{t('modals.settingsConfigured')}</p>
            )}
          </div>
        </div>

        <div className="flex flex-wrap gap-x-6 gap-y-1 text-sm text-slate-700 dark:text-slate-300">
          <span>{t('modals.setupStep1')}</span>
          <span>{t('modals.setupStep2')}</span>
          <span>{t('modals.setupStep3')}</span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleCopySql}
            className="touch-target px-3 py-2 rounded-lg bg-surface-light border border-surface-border hover:border-indigo-500/50 text-xs font-semibold text-slate-800 dark:text-slate-200 inline-flex items-center gap-1.5 transition-colors"
          >
            {sqlCopied ? <Check className="w-3.5 h-3.5 text-emerald-700 dark:text-emerald-400" /> : <Copy className="w-3.5 h-3.5 text-indigo-700 dark:text-indigo-400" />}
            <span>{sqlCopied ? t('modals.sqlCopied') : t('modals.copySqlBtn')}</span>
          </button>

          <a
            href={sqlEditorUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="touch-target px-3 py-2 rounded-lg bg-surface-light border border-surface-border hover:border-blood/50 text-xs font-semibold text-rose-700 dark:text-rose-400 inline-flex items-center gap-1.5 transition-colors"
          >
            <span>{t('modals.openSqlEditor')}</span>
            <ExternalLink className="w-3.5 h-3.5" />
          </a>

          <button
            type="button"
            onClick={() => {
              haptics.tap();
              onOpenSettings();
            }}
            className="touch-target px-3 py-2 rounded-lg bg-blood hover:bg-blood-hover text-white text-xs font-semibold inline-flex items-center gap-1.5 transition-colors sm:ml-auto"
          >
            <Settings className="w-3.5 h-3.5" />
            <span>{t('home.setupBtn')}</span>
          </button>
        </div>
      </section>

      {/* Role guide and install help */}
      {(onOpenGuide || onOpenPwaGuide) && (
        <section className="grid grid-cols-1 sm:grid-cols-[minmax(0,1.2fr)_minmax(0,0.8fr)] gap-3">
          {onOpenGuide && (
            <button
              type="button"
              onClick={() => {
                haptics.tap();
                onOpenGuide();
              }}
              className="p-4 rounded-xl bg-surface border border-surface-border hover:border-slate-500 flex items-center justify-between text-left transition-colors group"
            >
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-10 h-10 rounded-lg bg-surface-light border border-surface-border flex items-center justify-center text-indigo-700 dark:text-indigo-400 flex-shrink-0">
                  <BookOpen className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <h3 className="text-sm font-gothic font-bold text-slate-900 dark:text-slate-100 truncate">
                    {t('header.guide')}
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 truncate">
                    {t('modals.guideObjective')}
                  </p>
                </div>
              </div>
              <ArrowRight className="w-4 h-4 text-slate-600 dark:text-slate-400 group-hover:translate-x-0.5 transition-transform flex-shrink-0 ml-2" />
            </button>
          )}

          {onOpenPwaGuide && (
            <button
              type="button"
              onClick={() => {
                haptics.tap();
                onOpenPwaGuide();
              }}
              className="p-4 rounded-xl bg-surface border border-surface-border hover:border-slate-500 flex items-center justify-between text-left transition-colors group"
            >
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-10 h-10 rounded-lg bg-surface-light border border-surface-border flex items-center justify-center text-rose-700 dark:text-rose-400 flex-shrink-0">
                  <Download className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <h3 className="text-sm font-gothic font-bold text-slate-900 dark:text-slate-100 truncate">
                    {t('pwa.title')}
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 truncate">
                    {t('pwa.benefitTag')}
                  </p>
                </div>
              </div>
              <ArrowRight className="w-4 h-4 text-slate-600 dark:text-slate-400 group-hover:translate-x-0.5 transition-transform flex-shrink-0 ml-2" />
            </button>
          )}
        </section>
      )}
    </div>
  );
}
