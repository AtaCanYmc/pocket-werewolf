import React, { useState } from 'react';
import { useGame } from '@/context/GameContext';
import { useTranslation } from '@/context/LanguageContext';
import PhaseTimer from '@/components/game/PhaseTimer';
import { Moon, Skull, Eye, Heart, Sparkles, Check, Sun, Ban, Loader2 } from 'lucide-react';
import { ROLES } from '@/config/roles';
import DreamMathMinigame from '@/components/game/DreamMathMinigame';
import CupidPanel from '@/components/game/CupidPanel';
import TownChat from '@/components/game/TownChat';
import { haptics } from '@/utils/haptics';
import { nightFeedback } from '@/utils/nightFeedback';
import { NightActionType } from '@/types/game';

/**
 * NightPhase Component
 * 
 * Orchestrates the secret night phase. Players with active night roles (Werewolf, Seer,
 * Sorceress, Doctor, Bodyguard, Witch, Cupid) perform their abilities or choose to pass/skip, while sleeping villagers
 * play an interactive dream math minigame to stay engaged.
 * 
 * Features:
 * - Role-specific interactive action panels (Werewolf hunt, Seer and Sorceress inspect, Doctor heal, Bodyguard guard, Witch poison/save).
 * - Optional skip/pass action option for all active roles.
 * - Dream math minigame fallback for inactive roles and sleeping villagers.
 * - Real-time action status tracking for the room host.
 * - Host control to calculate casualties and transition the village to Dawn.
 */
export default function NightPhase() {
  const { room, players, me, isHost, nightActions, canHunt, packTargetId, nightProgress, submitNightAction, resolveNight, loading } = useGame();
  const { t } = useTranslation();
  const [witchPoisonTarget, setWitchPoisonTarget] = useState<string | null>(null);

  if (!room || !me) return null;

  const currentRound = room.round || 1;
  const isAlive = me.is_alive;
  const roleDef = (me.role && ROLES[me.role]) ? ROLES[me.role] : ROLES.Villager;
  const localizedRoleName = t(`roles.${roleDef.id}.name`) || roleDef.name;

  // Active player's action for this night round
  const myAction = nightActions.find(
    a => a.actor_id === me.id && a.round === currentRound
  );

  // Living players
  const alivePlayers = players.filter(p => p.is_alive);
  const otherAlivePlayers = alivePlayers.filter(p => p.id !== me.id);

  // 1. Werewolf Attack Action
  const handleWerewolfTarget = (targetId: string) => {
    nightFeedback();
    submitNightAction('werewolf_kill', targetId);
  };

  // 2. Seer and Sorceress Inspection Action (once per night; the database returns what they learn)
  const inspectionResult = myAction?.result;
  const inspection = me.role === 'Seer' ? {
    actionType: 'seer_inspect' as const,
    title: t('night.seerTitle'),
    prompt: t('night.seerTargetPrompt'),
    subtitle: t('night.seerSubtitle'),
    resultTitle: t('night.seerResultTitle'),
    finding: t(inspectionResult?.isEvil ? 'night.seerFoundEvil' : 'night.seerNotEvil'),
    hint: t('night.seerHint'),
    isAlert: Boolean(inspectionResult?.isEvil),
  } : me.role === 'Sorceress' ? {
    actionType: 'sorceress_inspect' as const,
    title: t('night.sorceressTitle'),
    prompt: t('night.sorceressTargetPrompt'),
    subtitle: t('night.sorceressSubtitle'),
    resultTitle: t('night.sorceressResultTitle'),
    finding: t(inspectionResult?.isSeer ? 'night.sorceressFoundSeer' : 'night.sorceressNotSeer'),
    hint: t('night.sorceressHint'),
    isAlert: Boolean(inspectionResult?.isSeer),
  } : null;
  const handleInspectionTarget = (actionType: NightActionType, targetId: string) => {
    nightFeedback();
    submitNightAction(actionType, targetId);
  };

  // 3. Doctor and Bodyguard Protection Action
  const protection = me.role === 'Doctor' ? {
    actionType: 'doctor_heal' as const,
    title: t('night.doctorTitle'),
    prompt: t('night.doctorTargetPrompt'),
    subtitle: t('night.doctorSubtitle'),
    targets: room.settings?.allowSelfProtect === false ? otherAlivePlayers : alivePlayers,
  } : me.role === 'Bodyguard' ? {
    actionType: 'bodyguard_guard' as const,
    title: t('night.bodyguardTitle'),
    prompt: t('night.bodyguardTargetPrompt'),
    subtitle: t('night.bodyguardSubtitle'),
    targets: otherAlivePlayers,
  } : null;
  const handleProtectionTarget = (actionType: NightActionType, targetId: string) => {
    nightFeedback();
    submitNightAction(actionType, targetId);
  };

  // 4. Witch Poison Action
  const handleWitchPoison = (targetId: string) => {
    nightFeedback();
    setWitchPoisonTarget(targetId);
    submitNightAction('witch_kill', targetId);
  };

  const handleResolveNightWithHaptics = async () => {
    haptics.impact();
    await resolveNight();
  };

  return (
    <div className="max-w-3xl w-full mx-auto px-3 sm:px-4 py-2 sm:py-4 space-y-4 sm:space-y-5 animate-fade-in pb-16 md:pb-6">
      {/* Night Header (Flat Dark Minimalist Style) */}
      <div className="bg-surface border border-surface-border rounded-2xl p-4 sm:p-6 shadow-flat text-center relative overflow-hidden">
        <div className="flex items-center justify-center gap-2 mb-1 sm:mb-1.5">
          <Moon className="w-4 h-4 text-indigo-700 dark:text-indigo-400" />
          <span className="text-[11px] sm:text-xs font-mono font-semibold tracking-widest text-indigo-700 dark:text-indigo-400 uppercase">
            {t('night.nightTag', { round: currentRound })}
          </span>
        </div>

        <h2 className="font-gothic text-xl sm:text-3xl font-bold text-slate-900 dark:text-slate-100 mb-1">
          {t('night.title')}
        </h2>
        <p className="text-[11px] sm:text-xs text-slate-600 dark:text-slate-400 max-w-md mx-auto leading-relaxed">
          {t('night.subtitle')}
        </p>

        {/* Player Role Badge */}
        <div className="mt-3 inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-surface-light border border-surface-border text-xs font-medium">
          <div className="w-5 h-5 rounded-full overflow-hidden flex-shrink-0 bg-surface border border-surface-border">
            <img src={roleDef.image} alt={localizedRoleName} className="w-full h-full object-cover" />
          </div>
          <span className="text-slate-700 dark:text-slate-300">
            <span>{t('night.yourRole')}</span>{' '}
            <strong className="text-slate-900 dark:text-slate-100 font-gothic">{localizedRoleName}</strong>
          </span>
        </div>

        <div className="mt-4 empty:hidden">
          <PhaseTimer />
        </div>
      </div>

      {/* Role Action Panel */}
      {!isAlive ? (
        // Dead Player View
        <div className="bg-surface border border-surface-border rounded-2xl p-4 sm:p-6 text-center space-y-2">
          <Skull className="w-8 h-8 text-rose-700 dark:text-rose-500 mx-auto" />
          <h3 className="font-gothic font-bold text-base sm:text-lg text-slate-800 dark:text-slate-200">{t('night.deadTitle')}</h3>
          <p className="text-xs text-slate-600 dark:text-slate-400 max-w-sm mx-auto">
            {t('night.deadSubtitle')}
          </p>
        </div>
      ) : canHunt ? (
        // 🐺 Werewolf View
        <div className="bg-surface border border-surface-border rounded-2xl p-4 sm:p-5 shadow-flat space-y-3 sm:space-y-4">
          <div className="flex items-center justify-between border-b border-surface-border pb-3">
            <div className="flex items-center gap-2">
              <Skull className="w-4 h-4 text-rose-700 dark:text-rose-400" />
              <h3 className="font-gothic font-bold text-slate-900 dark:text-slate-100 text-sm sm:text-base">{t('night.wolfTitle')}</h3>
            </div>
            <span className="text-xs text-rose-700 dark:text-rose-400 font-mono">{t('night.wolfTargetPrompt')}</span>
          </div>

          <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
            {t('night.wolfSubtitle')}
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 sm:gap-3">
            {otherAlivePlayers.map((p) => {
              const isSelected = myAction?.target_id === p.id;
              const isTeammate = p.role === 'Werewolf' || p.role === 'ShadowWolf';

              return (
                <button
                  key={p.id}
                  onClick={() => handleWerewolfTarget(p.id)}
                  aria-pressed={isSelected}
                  className={`p-3 rounded-xl border flex items-center justify-between transition-all active:scale-[0.98] ${
                    isSelected
                      ? 'bg-rose-50 dark:bg-rose-950/30 text-rose-900 dark:text-rose-100 border-rose-500/60 shadow-flat-sm'
                      : 'bg-surface-light border-surface-border hover:border-slate-600 text-slate-900 dark:text-slate-100'
                  }`}
                >
                  <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
                    <div className="w-9 h-9 rounded-xl bg-surface border border-surface-border flex items-center justify-center text-lg flex-shrink-0">
                      {p.avatar || '👤'}
                    </div>
                    <div className="text-left min-w-0 truncate">
                      <span className="text-xs sm:text-sm font-semibold block truncate">{p.name}</span>
                      {isTeammate && (
                        <span className="text-[10px] text-rose-700 dark:text-rose-400 font-mono font-medium block truncate">{t('night.wolfTeammate')}</span>
                      )}
                    </div>
                  </div>
                  {isSelected && <Check className="w-4 h-4 text-rose-700 dark:text-rose-400 flex-shrink-0 ml-2" />}
                </button>
              );
            })}

            {/* Werewolf Skip / Pass Card */}
            <button
              type="button"
              onClick={() => {
                nightFeedback();
                submitNightAction('werewolf_kill', null);
              }}
              aria-pressed={myAction?.action_type === 'werewolf_kill' && myAction?.target_id === null}
              className={`p-3 rounded-xl border flex items-center justify-between transition-all active:scale-[0.98] col-span-1 sm:col-span-2 ${
                myAction?.action_type === 'werewolf_kill' && myAction?.target_id === null
                  ? 'bg-amber-50 dark:bg-amber-950/30 text-amber-900 dark:text-amber-100 border-amber-500/60 shadow-flat-sm'
                  : 'bg-surface-light border-surface-border hover:border-slate-600 text-slate-700 dark:text-slate-300'
              }`}
            >
              <div className="flex items-center gap-3">
                <div className="p-2 rounded-lg bg-surface border border-surface-border text-amber-700 dark:text-amber-400">
                  <Ban className="w-4 h-4" />
                </div>
                <div className="text-left">
                  <span className="text-xs sm:text-sm font-bold font-gothic block text-slate-900 dark:text-slate-100">{t('night.skipActionTitle')}</span>
                  <span className="text-[10px] text-slate-600 dark:text-slate-400">{t('night.skipActionSubtitle')}</span>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-[9px] font-mono font-medium px-2 py-0.5 rounded bg-amber-100 dark:bg-amber-950/40 border border-amber-500/30 text-amber-700 dark:text-amber-400 uppercase">
                  {t('night.skipBadge')}
                </span>
                {myAction?.action_type === 'werewolf_kill' && myAction?.target_id === null && <Check className="w-4 h-4 text-amber-700 dark:text-amber-400" />}
              </div>
            </button>
          </div>

          <div className="pt-2">
            <TownChat channel="werewolf" />
          </div>
        </div>
      ) : inspection ? (
        // 🔮 Seer and Sorceress View
        <div className="bg-surface border border-surface-border rounded-2xl p-4 sm:p-5 shadow-flat space-y-3 sm:space-y-4">
          <div className="flex items-center justify-between border-b border-surface-border pb-3">
            <div className="flex items-center gap-2">
              <Eye className="w-4 h-4 text-indigo-700 dark:text-indigo-400" />
              <h3 className="font-gothic font-bold text-slate-900 dark:text-slate-100 text-sm sm:text-base">{inspection.title}</h3>
            </div>
            <span className="text-xs text-indigo-700 dark:text-indigo-400 font-mono">{inspection.prompt}</span>
          </div>

          <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
            {inspection.subtitle}
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 sm:gap-3">
            {otherAlivePlayers.map((p) => {
              const isSelected = myAction?.target_id === p.id;
              return (
                <button
                  key={p.id}
                  onClick={() => handleInspectionTarget(inspection.actionType, p.id)}
                  disabled={Boolean(myAction)}
                  aria-pressed={isSelected}
                  className={`p-3 rounded-xl border flex items-center justify-between transition-all active:scale-[0.98] ${
                    isSelected
                      ? 'bg-indigo-50 dark:bg-indigo-950/30 text-indigo-900 dark:text-indigo-100 border-indigo-500/60 shadow-flat-sm'
                      : 'bg-surface-light border-surface-border hover:border-slate-600 text-slate-900 dark:text-slate-100'
                  }`}
                >
                  <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
                    <div className="w-9 h-9 rounded-xl bg-surface border border-surface-border flex items-center justify-center text-lg flex-shrink-0">
                      {p.avatar || '👤'}
                    </div>
                    <span className="text-xs sm:text-sm font-semibold truncate block">{p.name}</span>
                  </div>
                  {isSelected && <Check className="w-4 h-4 text-indigo-700 dark:text-indigo-400 flex-shrink-0 ml-2" />}
                </button>
              );
            })}

            {/* Inspection Skip / Pass Card */}
            <button
              type="button"
              onClick={() => {
                nightFeedback();
                submitNightAction(inspection.actionType, null);
              }}
              disabled={Boolean(myAction)}
              aria-pressed={myAction?.target_id === null}
              className={`p-3 rounded-xl border flex items-center justify-between transition-all active:scale-[0.98] col-span-1 sm:col-span-2 ${
                myAction?.target_id === null
                  ? 'bg-amber-50 dark:bg-amber-950/30 text-amber-900 dark:text-amber-100 border-amber-500/60 shadow-flat-sm'
                  : 'bg-surface-light border-surface-border hover:border-slate-600 text-slate-700 dark:text-slate-300'
              }`}
            >
              <div className="flex items-center gap-3">
                <div className="p-2 rounded-lg bg-surface border border-surface-border text-amber-700 dark:text-amber-400">
                  <Ban className="w-4 h-4" />
                </div>
                <div className="text-left">
                  <span className="text-xs sm:text-sm font-bold font-gothic block text-slate-900 dark:text-slate-100">{t('night.skipActionTitle')}</span>
                  <span className="text-[10px] text-slate-600 dark:text-slate-400">{t('night.skipActionSubtitle')}</span>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-[9px] font-mono font-medium px-2 py-0.5 rounded bg-amber-100 dark:bg-amber-950/40 border border-amber-500/30 text-amber-700 dark:text-amber-400 uppercase">
                  {t('night.skipBadge')}
                </span>
                {myAction?.target_id === null && <Check className="w-4 h-4 text-amber-700 dark:text-amber-400" />}
              </div>
            </button>
          </div>

          {inspectionResult && (
            <div
              className={`p-3.5 rounded-xl border mt-3 flex items-center gap-3 animate-slide-up ${
                inspection.isAlert
                  ? 'bg-rose-50 dark:bg-rose-950/30 border-rose-500/50 text-rose-900 dark:text-rose-200'
                  : 'bg-emerald-50 dark:bg-emerald-950/30 border-emerald-500/50 text-emerald-900 dark:text-emerald-200'
              }`}
            >
              <Sparkles className="w-5 h-5 flex-shrink-0" />
              <div>
                <p className="font-gothic font-bold text-xs sm:text-sm">
                  {inspectionResult.targetId ? (
                    <>
                      <span>{inspection.resultTitle}</span>{' '}
                      <strong className="text-indigo-800 dark:text-indigo-300">{inspectionResult.targetName}</strong>{' '}
                      <strong className="text-indigo-900 dark:text-indigo-200">{inspection.finding}</strong>!
                    </>
                  ) : (
                    <span>{t('night.skipActionTitle')} ({t('night.passSkipped')})</span>
                  )}
                </p>
                <p className="text-[11px] opacity-75 mt-0.5">
                  {inspection.hint}
                </p>
              </div>
            </div>
          )}
        </div>
      ) : protection ? (
        // 💉 Doctor and Bodyguard View
        <div className="bg-surface border border-surface-border rounded-2xl p-4 sm:p-5 shadow-flat space-y-3 sm:space-y-4">
          <div className="flex items-center justify-between border-b border-surface-border pb-3">
            <div className="flex items-center gap-2">
              <Heart className="w-4 h-4 text-sky-700 dark:text-sky-400" />
              <h3 className="font-gothic font-bold text-slate-900 dark:text-slate-100 text-sm sm:text-base">{protection.title}</h3>
            </div>
            <span className="text-xs text-sky-700 dark:text-sky-400 font-mono">{protection.prompt}</span>
          </div>

          <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
            {protection.subtitle}
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 sm:gap-3">
            {protection.targets.map((p) => {
              const isSelected = myAction?.target_id === p.id;
              const isMe = p.id === me.id;

              return (
                <button
                  key={p.id}
                  onClick={() => handleProtectionTarget(protection.actionType, p.id)}
                  aria-pressed={isSelected}
                  className={`p-3 rounded-xl border flex items-center justify-between transition-all active:scale-[0.98] ${
                    isSelected
                      ? 'bg-sky-50 dark:bg-sky-950/30 text-sky-900 dark:text-sky-100 border-sky-500/60 shadow-flat-sm'
                      : 'bg-surface-light border-surface-border hover:border-slate-600 text-slate-900 dark:text-slate-100'
                  }`}
                >
                  <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
                    <div className="w-9 h-9 rounded-xl bg-surface border border-surface-border flex items-center justify-center text-lg flex-shrink-0">
                      {p.avatar || '👤'}
                    </div>
                    <div className="flex items-center gap-1.5 min-w-0 truncate">
                      <span className="text-xs sm:text-sm font-semibold truncate block">
                        {p.name}
                      </span>
                      {isMe && (
                        <span className="text-[10px] text-sky-700 dark:text-sky-400 font-medium flex-shrink-0">
                          {t('lobby.you')}
                        </span>
                      )}
                    </div>
                  </div>
                  {isSelected && <Check className="w-4 h-4 text-sky-700 dark:text-sky-400 flex-shrink-0 ml-2" />}
                </button>
              );
            })}

            {/* Doctor and Bodyguard Skip / Pass Card */}
            <button
              type="button"
              onClick={() => {
                nightFeedback();
                submitNightAction(protection.actionType, null);
              }}
              aria-pressed={myAction?.action_type === protection.actionType && myAction?.target_id === null}
              className={`p-3 rounded-xl border flex items-center justify-between transition-all active:scale-[0.98] col-span-1 sm:col-span-2 ${
                myAction?.action_type === protection.actionType && myAction?.target_id === null
                  ? 'bg-amber-50 dark:bg-amber-950/30 text-amber-900 dark:text-amber-100 border-amber-500/60 shadow-flat-sm'
                  : 'bg-surface-light border-surface-border hover:border-slate-600 text-slate-700 dark:text-slate-300'
              }`}
            >
              <div className="flex items-center gap-3">
                <div className="p-2 rounded-lg bg-surface border border-surface-border text-amber-700 dark:text-amber-400">
                  <Ban className="w-4 h-4" />
                </div>
                <div className="text-left">
                  <span className="text-xs sm:text-sm font-bold font-gothic block text-slate-900 dark:text-slate-100">{t('night.skipActionTitle')}</span>
                  <span className="text-[10px] text-slate-600 dark:text-slate-400">{t('night.skipActionSubtitle')}</span>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-[9px] font-mono font-medium px-2 py-0.5 rounded bg-amber-100 dark:bg-amber-950/40 border border-amber-500/30 text-amber-700 dark:text-amber-400 uppercase">
                  {t('night.skipBadge')}
                </span>
                {myAction?.action_type === protection.actionType && myAction?.target_id === null && <Check className="w-4 h-4 text-amber-700 dark:text-amber-400" />}
              </div>
            </button>
          </div>
        </div>
      ) : me.role === 'Witch' ? (
        // 🧙‍♀️ Witch View
        <div className="bg-surface border border-surface-border rounded-2xl p-4 sm:p-5 shadow-flat space-y-3 sm:space-y-4">
          <div className="flex items-center justify-between border-b border-surface-border pb-3">
            <div className="flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-purple-700 dark:text-purple-400" />
              <h3 className="font-gothic font-bold text-slate-900 dark:text-slate-100 text-sm sm:text-base">{t('night.witchTitle')}</h3>
            </div>
            <span className="text-xs text-purple-700 dark:text-purple-400 font-mono">{t('night.witchTargetPrompt')}</span>
          </div>

          <div className="space-y-4">
            {/* Witch Save Potion */}
            {(() => {
              const hasUsedSave = Boolean(me.witch_used_save);
              const hasUsedKill = Boolean(me.witch_used_kill);
              const wolfVictim = players.find(p => p.id === packTargetId);
              const isSavingThisRound = myAction?.action_type === 'witch_heal' && Boolean(myAction?.target_id);

              return (
                <>
                  <div className="p-3 rounded-xl bg-surface-light border border-surface-border space-y-2">
                    <p className="text-xs font-semibold text-emerald-800 dark:text-emerald-300">{t('night.witchSaveTitle')}</p>
                    {hasUsedSave ? (
                      <p className="text-[11px] text-slate-600 dark:text-slate-400">{t('night.witchUsedSave')}</p>
                    ) : wolfVictim ? (
                      <button
                        type="button"
                        onClick={() => {
                          nightFeedback();
                          submitNightAction('witch_heal', wolfVictim.id);
                        }}
                        aria-pressed={isSavingThisRound}
                        className={`w-full p-2.5 rounded-xl border text-left text-xs font-medium flex items-center justify-between transition-all active:scale-[0.98] ${
                          isSavingThisRound
                            ? 'bg-emerald-50 dark:bg-emerald-950/30 border-emerald-500/60 text-emerald-900 dark:text-emerald-200'
                            : 'bg-surface border-surface-border text-slate-800 dark:text-slate-200 hover:border-emerald-500/40'
                        }`}
                      >
                        <span>{t('night.witchSaveBtn', { name: wolfVictim.name })}</span>
                        {isSavingThisRound && <Check className="w-4 h-4 text-emerald-700 dark:text-emerald-400" />}
                      </button>
                    ) : (
                      <p className="text-[11px] text-slate-600 dark:text-slate-400">{t('night.skipActionSubtitle')}</p>
                    )}
                  </div>

                  <div>
                    <p className="text-xs font-semibold text-purple-800 dark:text-purple-300 mb-2">{t('night.witchPoison')}</p>
                    {hasUsedKill ? (
                      <p className="text-[11px] text-slate-600 dark:text-slate-400 p-2.5 rounded-xl bg-surface-light border border-surface-border">
                        {t('night.witchUsedPoison')}
                      </p>
                    ) : (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 sm:gap-2.5">
                        {otherAlivePlayers.map((p) => (
                          <button
                            key={p.id}
                            onClick={() => handleWitchPoison(p.id)}
                            aria-pressed={witchPoisonTarget === p.id}
                            className={`p-2.5 rounded-xl border text-left text-xs font-medium flex items-center justify-between transition-all active:scale-[0.98] ${
                              witchPoisonTarget === p.id
                                ? 'bg-purple-50 dark:bg-purple-950/30 border-purple-500/60 text-purple-900 dark:text-purple-200 shadow-flat-sm'
                                : 'bg-surface-light border-surface-border text-slate-700 dark:text-slate-300 hover:border-slate-600'
                            }`}
                          >
                            <span>{p.avatar} {p.name}</span>
                            {witchPoisonTarget === p.id && <Check className="w-4 h-4 text-purple-700 dark:text-purple-400" />}
                          </button>
                        ))}

                        {/* Witch Skip / Pass Card */}
                        <button
                          type="button"
                          onClick={() => {
                            nightFeedback();
                            setWitchPoisonTarget(null);
                            submitNightAction('witch_kill', null);
                          }}
                          aria-pressed={myAction?.action_type === 'witch_kill' && myAction?.target_id === null}
                          className={`p-2.5 rounded-xl border flex items-center justify-between transition-all active:scale-[0.98] col-span-1 sm:col-span-2 ${
                            myAction?.action_type === 'witch_kill' && myAction?.target_id === null
                              ? 'bg-amber-50 dark:bg-amber-950/30 text-amber-900 dark:text-amber-100 border-amber-500/60 shadow-flat-sm'
                              : 'bg-surface-light border-surface-border hover:border-slate-600 text-slate-700 dark:text-slate-300'
                          }`}
                        >
                          <div className="flex items-center gap-2">
                            <Ban className="w-4 h-4 text-amber-700 dark:text-amber-400" />
                            <span className="text-xs font-bold font-gothic text-slate-900 dark:text-slate-100">{t('night.skipActionTitle')}</span>
                          </div>
                          <span className="text-[9px] font-mono font-medium px-2 py-0.5 rounded bg-amber-100 dark:bg-amber-950/40 border border-amber-500/30 text-amber-700 dark:text-amber-400 uppercase">
                            {t('night.skipBadge')}
                          </span>
                        </button>
                      </div>
                    )}
                  </div>
                </>
              );
            })()}
          </div>
        </div>
      ) : me.role === 'Cupid' && currentRound === 1 ? (
        <CupidPanel />
      ) : (
        // 😴 Dream Math Minigame for Sleeping Villagers & Inactive Roles
        <DreamMathMinigame />
      )}

      {/* Host Controls for Resolving Night */}
      {isHost && nightProgress && (() => {
        const allCompleted = nightProgress.completed >= nightProgress.required;
        const canAdvance = allCompleted && !loading;

        return (
          <div className="bg-surface border border-surface-border rounded-2xl p-4 sm:p-5 shadow-flat flex flex-col sm:flex-row items-center justify-between gap-3 sm:gap-4">
            <div>
              <div className="flex items-center gap-2">
                <h3 className="font-gothic font-bold text-slate-900 dark:text-slate-100 text-sm sm:text-base">{t('night.hostControlTitle')}</h3>
                <span className={`text-[10px] font-mono font-semibold px-2 py-0.5 rounded-full border ${
                  allCompleted
                    ? 'bg-emerald-100 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-400 border-emerald-500/30'
                    : 'bg-amber-100 dark:bg-amber-950/40 text-amber-700 dark:text-amber-400 border-amber-500/30'
                }`}>
                  {nightProgress.completed} / {nightProgress.required}
                </span>
              </div>
              <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
                {allCompleted ? t('night.allActionsReady') : t('night.hostControlSubtitle')}
              </p>
            </div>
            <button
              onClick={handleResolveNightWithHaptics}
              disabled={!canAdvance}
              className={`w-full sm:w-auto py-3 px-5 sm:px-6 rounded-xl font-gothic font-bold text-xs sm:text-sm tracking-wider uppercase transition-all flex items-center justify-center gap-2 flex-shrink-0 ${
                canAdvance
                  ? 'bg-amber-700 hover:bg-amber-800 text-white active:scale-[0.98] cursor-pointer shadow-flat-sm'
                  : 'bg-surface-light border border-surface-border text-slate-600 dark:text-slate-400 cursor-not-allowed opacity-50'
              }`}
            >
              {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sun className="w-4 h-4 fill-current" />}
              <span>
                {loading
                  ? t('night.resolvingBtn')
                  : canAdvance
                  ? t('night.advanceDawnBtn')
                  : t('night.advanceDawnBtnDisabled', {
                      completed: nightProgress.completed,
                      total: nightProgress.required,
                    })}
              </span>
            </button>
          </div>
        );
      })()}
    </div>
  );
}
