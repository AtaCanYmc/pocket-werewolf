import React, { useState, useEffect } from 'react';
import { useGame } from '@/context/GameContext';
import { useTranslation } from '@/context/LanguageContext';
import { Play, Plus, ArrowRight, Sparkles, Users, Lock, Loader2, BookOpen, Download, Database, Copy, Check, ExternalLink, Settings } from 'lucide-react';
import { AVATARS } from '@/utils/session';
import { checkAdminPasswordRequired } from '@/services/gameEngine';
import { haptics } from '@/utils/haptics';
import { ROLES } from '@/config/roles';
import { RoleId } from '@/types/game';
import { parseProjectRef } from '@/lib/supabase';
import schemaSql from '../../supabase/schema.sql?raw';

interface HomeProps {
  onOpenSettings: () => void;
  onOpenGuide?: () => void;
  onOpenPwaGuide?: () => void;
}

const FEATURED_ROLES: RoleId[] = ['Werewolf', 'Seer', 'Hunter', 'Witch', 'Doctor'];

export default function Home({ onOpenSettings, onOpenGuide, onOpenPwaGuide }: HomeProps) {
  const { profile, updateProfile, createRoom, joinRoom, credentials, loading, error } = useGame();
  const { t } = useTranslation();
  const initialJoinCode = new URLSearchParams(window.location.search).get('code')?.toUpperCase() ?? '';
  const [name, setName] = useState<string>(profile.name);
  const [avatar, setAvatar] = useState<string>(profile.avatar);
  const [joinCode, setJoinCode] = useState<string>(initialJoinCode);
  const [activeTab, setActiveTab] = useState<'create' | 'join'>(initialJoinCode ? 'join' : 'create');
  const [showAvatarPicker, setShowAvatarPicker] = useState<boolean>(false);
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

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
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
      await createRoom(null, undefined, adminPasswordInput.trim());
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

  const handleJoin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!joinCode.trim()) return;
    haptics.tap();
    if (!credentials.isConfigured) {
      onOpenSettings();
      return;
    }
    updateProfile(name, avatar);
    await joinRoom(joinCode);
    haptics.success();
  };

  const matchSteps = [
    { num: '01', title: t('landing.step1Title'), desc: t('landing.step1Desc') },
    { num: '02', title: t('landing.step2Title'), desc: t('landing.step2Desc') },
    { num: '03', title: t('landing.step3Title'), desc: t('landing.step3Desc') },
    { num: '04', title: t('landing.step4Title'), desc: t('landing.step4Desc') },
  ];

  return (
    <div className="max-w-5xl w-full mx-auto px-3 sm:px-6 py-4 sm:py-8 space-y-10 sm:space-y-14 animate-fade-in pb-16">
      {/* Section 1: Asymmetric Split Hero + Live Play Console */}
      <section className="grid grid-cols-1 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,0.85fr)] gap-6 lg:gap-10 items-start">
        {/* Left: Editorial Hero & Featured Roles */}
        <div className="space-y-5 sm:space-y-6 min-w-0">
          <div className="space-y-3">
            <div className="flex items-center gap-3">
              <span className="text-[10px] sm:text-xs font-mono uppercase tracking-[0.14em] text-blood font-semibold">
                {t('landing.eyebrow')}
              </span>
              <span className="h-px flex-1 bg-surface-border" />
            </div>

            <h1 className="font-gothic not-italic text-3xl sm:text-5xl font-black text-slate-900 dark:text-slate-100 tracking-tight leading-[1.08] break-words">
              {t('app.title')}
            </h1>

            <p className="text-sm sm:text-base text-slate-600 dark:text-slate-400 max-w-lg leading-relaxed">
              {t('app.subtitle')}
            </p>
          </div>

          {/* Factual Metadata Strip */}
          <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono text-slate-600 dark:text-slate-300">
            {[
              t('landing.factRoles'),
              t('landing.factPhases'),
              t('landing.factLanguages'),
              t('landing.factServerless'),
            ].map((fact) => (
              <span
                key={fact}
                className="px-2.5 py-1 rounded-md bg-surface border border-surface-border"
              >
                {fact}
              </span>
            ))}
          </div>

          {/* Featured Role Artwork Strip */}
          <div className="space-y-2.5 pt-1">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-mono uppercase tracking-wider text-slate-500 dark:text-slate-400">
                {t('landing.showcaseTitle')}
              </span>
              {onOpenGuide && (
                <button
                  type="button"
                  onClick={() => {
                    haptics.tap();
                    onOpenGuide();
                  }}
                  className="text-xs font-medium text-blood hover:underline inline-flex items-center gap-1 whitespace-nowrap"
                >
                  <span>{t('landing.showcaseCta')}</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            <div className="grid grid-cols-5 gap-2">
              {FEATURED_ROLES.map((roleId, idx) => {
                const role = ROLES[roleId];
                const roleName = t(`roles.${roleId}.name`) || role.name;
                return (
                  <button
                    key={roleId}
                    type="button"
                    onClick={() => {
                      if (!onOpenGuide) return;
                      haptics.tap();
                      onOpenGuide();
                    }}
                    className="group text-left rounded-lg border border-surface-border bg-surface overflow-hidden hover:border-slate-500 transition-colors"
                  >
                    <div className="aspect-[3/4] w-full overflow-hidden bg-surface-light">
                      <img
                        src={role.image}
                        alt={roleName}
                        fetchPriority={idx === 0 ? 'high' : undefined}
                        loading={idx === 0 ? undefined : 'lazy'}
                        className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-200"
                      />
                    </div>
                    <div className="px-1.5 py-1 border-t border-surface-border">
                      <span className="block text-[10px] font-medium text-slate-700 dark:text-slate-200 truncate">
                        {roleName}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Right: Interactive Play Console */}
        <div className="space-y-3.5 min-w-0">
          {!credentials.isConfigured && (
            <div
              onClick={() => {
                haptics.tap();
                onOpenSettings();
              }}
              className="p-3 rounded-xl bg-amber-950/20 border border-amber-500/30 text-amber-300 text-xs flex items-center justify-between cursor-pointer hover:bg-amber-950/30 transition-colors"
            >
              <div className="flex items-center gap-2 min-w-0">
                <Sparkles className="w-4 h-4 text-amber-400 flex-shrink-0" />
                <span className="truncate">{t('home.supabaseWarning')}</span>
              </div>
              <span className="font-semibold underline text-[11px] flex-shrink-0 ml-2">{t('home.setupBtn')}</span>
            </div>
          )}

          {error && (
            <div
              onClick={() => {
                haptics.tap();
                onOpenSettings();
              }}
              className="p-3 rounded-xl bg-rose-950/20 border border-rose-500/30 text-rose-300 text-xs text-center flex flex-col items-center justify-center gap-1 cursor-pointer hover:bg-rose-950/30 transition-colors"
            >
              <span className="font-medium">⚠️ {error}</span>
              <span className="text-[11px] text-rose-400 font-semibold underline">
                {t('home.setupBtn')}
              </span>
            </div>
          )}

          <div className="bg-surface border border-surface-border rounded-2xl p-4 sm:p-5 space-y-4">
            {/* Player Profile Row */}
            <div className="space-y-2.5 pb-4 border-b border-surface-border">
              <span className="text-[10px] font-mono uppercase tracking-widest text-slate-400 font-medium block">
                {t('home.profileTitle')}
              </span>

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
                  <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    {t('home.playerName')}
                  </label>
                  <input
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
                        avatar === av ? 'bg-blood/20 border border-blood/50' : 'hover:bg-slate-800'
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
                    : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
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
                    : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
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
                    <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
                      <Lock className="w-3.5 h-3.5 text-amber-500" />
                      <span>{t('home.adminPasswordLabel')}</span>
                    </label>
                    <input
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
              </form>
            ) : (
              <form onSubmit={handleJoin} className="space-y-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1.5 text-center">
                    {t('home.joinSubtitle')}
                  </label>
                  <input
                    type="text"
                    value={joinCode}
                    onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                    placeholder={t('home.codePlaceholder')}
                    maxLength={8}
                    autoCapitalize="characters"
                    autoCorrect="off"
                    spellCheck="false"
                    className="w-full py-3 px-4 text-center font-mono font-black text-xl sm:text-2xl tracking-widest uppercase rounded-xl bg-surface-light border border-surface-border text-blood placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:border-slate-500"
                  />
                </div>
                <button
                  type="submit"
                  disabled={loading || !joinCode.trim()}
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

      {/* Section 2: How a Match Unfolds (4-stage numbered strip) */}
      <section className="border-t border-surface-border pt-7 sm:pt-8 space-y-5">
        <div className="flex items-center justify-between gap-4">
          <h2 className="font-gothic not-italic text-lg sm:text-xl font-bold text-slate-900 dark:text-slate-100">
            {t('landing.flowTitle')}
          </h2>
          <span className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
            {t('landing.factPhases')}
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {matchSteps.map((step) => (
            <div
              key={step.num}
              className="p-4 rounded-xl bg-surface border border-surface-border space-y-2"
            >
              <span className="text-xs font-mono font-bold text-blood block">
                {step.num}
              </span>
              <h3 className="font-gothic not-italic text-sm font-bold text-slate-900 dark:text-slate-100">
                {step.title}
              </h3>
              <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                {step.desc}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* Section 2.5: Supabase Quick Setup */}
      <section className="rounded-2xl bg-surface border border-surface-border p-4 sm:p-5 space-y-4">
        <div className="flex items-center justify-between gap-3 flex-wrap">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-lg bg-surface-light border border-surface-border flex items-center justify-center text-blood flex-shrink-0">
              <Database className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h2 className="font-gothic not-italic text-sm sm:text-base font-bold text-slate-900 dark:text-slate-100 truncate">
                {t('modals.sqlTitle')}
              </h2>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                {t('modals.sqlSub')}
              </p>
            </div>
          </div>

          <span
            className={`px-2.5 py-1 rounded-md text-[10px] font-mono font-semibold border ${
              credentials.isConfigured
                ? 'bg-emerald-950/30 border-emerald-500/30 text-emerald-400'
                : 'bg-amber-950/30 border-amber-500/30 text-amber-400'
            }`}
          >
            {credentials.isConfigured ? t('modals.connected') : t('home.setupBtn')}
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-[11px] font-mono">
          <div className="px-3 py-2 rounded-lg bg-surface-light border border-surface-border text-slate-700 dark:text-slate-300">
            {t('modals.setupStep1')}
          </div>
          <div className="px-3 py-2 rounded-lg bg-surface-light border border-surface-border text-slate-700 dark:text-slate-300">
            {t('modals.setupStep2')}
          </div>
          <div className="px-3 py-2 rounded-lg bg-surface-light border border-surface-border text-slate-700 dark:text-slate-300">
            {t('modals.setupStep3')}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleCopySql}
            className="px-3 py-2 rounded-lg bg-surface-light border border-surface-border hover:border-indigo-500/50 text-xs font-semibold text-slate-800 dark:text-slate-200 inline-flex items-center gap-1.5 transition-colors"
          >
            {sqlCopied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5 text-indigo-400" />}
            <span>{sqlCopied ? t('modals.sqlCopied') : t('modals.copySqlBtn')}</span>
          </button>

          <a
            href={sqlEditorUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="px-3 py-2 rounded-lg bg-surface-light border border-surface-border hover:border-blood/50 text-xs font-semibold text-blood inline-flex items-center gap-1.5 transition-colors"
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
            className="px-3 py-2 rounded-lg bg-blood hover:bg-blood-hover text-white text-xs font-semibold inline-flex items-center gap-1.5 transition-colors sm:ml-auto"
          >
            <Settings className="w-3.5 h-3.5" />
            <span>{t('home.setupBtn')}</span>
          </button>
        </div>
      </section>

      {/* Section 3: Asymmetric Guide & PWA Strip */}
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
                <div className="w-10 h-10 rounded-lg bg-surface-light border border-surface-border flex items-center justify-center text-indigo-400 flex-shrink-0">
                  <BookOpen className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <h3 className="text-sm font-gothic not-italic font-bold text-slate-900 dark:text-slate-100 truncate">
                    {t('header.guide')}
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 truncate">
                    {t('modals.guideObjective')}
                  </p>
                </div>
              </div>
              <ArrowRight className="w-4 h-4 text-slate-400 group-hover:translate-x-0.5 transition-transform flex-shrink-0 ml-2" />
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
                <div className="w-10 h-10 rounded-lg bg-surface-light border border-surface-border flex items-center justify-center text-blood flex-shrink-0">
                  <Download className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <h3 className="text-sm font-gothic not-italic font-bold text-slate-900 dark:text-slate-100 truncate">
                    {t('pwa.title')}
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 truncate">
                    {t('pwa.benefitTag')}
                  </p>
                </div>
              </div>
              <ArrowRight className="w-4 h-4 text-slate-400 group-hover:translate-x-0.5 transition-transform flex-shrink-0 ml-2" />
            </button>
          )}
        </section>
      )}
    </div>
  );
}
