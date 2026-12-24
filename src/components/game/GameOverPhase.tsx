import React, { useEffect } from 'react';
import { useGame } from '@/context/GameContext';
import { useTranslation } from '@/context/LanguageContext';
import confetti from 'canvas-confetti';
import { Trophy, RotateCcw, Skull, Shield, Drama, Loader2, DoorOpen } from 'lucide-react';
import { ROLES } from '@/config/roles';
import { haptics } from '@/utils/haptics';
import MyRecord from '@/components/game/MyRecord';
import Awards from '@/components/game/Awards';
import MatchSummary from '@/components/game/MatchSummary';
import ShareResult from '@/components/game/ShareResult';
import { outcomeKey, winningSurvivors } from '@/utils/gameEvents';

export default function GameOverPhase() {
  const { room, players, isHost, startGame, resetToLobby, loading } = useGame();
  const { t } = useTranslation();

  const jester = players.find(p => p.role === 'Jester' && p.death_reason === 'lynched');
  const result = {
    evil: { image: ROLES.Werewolf.image, title: 'werewolvesWon', tone: 'bg-rose-50 dark:bg-rose-950/20 border-rose-500/40' },
    good: { image: ROLES.Villager.image, title: 'villagersWon', tone: 'bg-emerald-50 dark:bg-emerald-950/20 border-emerald-500/40' },
    jester: { image: ROLES.Jester.image, title: 'jesterWon', tone: 'bg-amber-50 dark:bg-amber-950/20 border-amber-500/40' },
    draw: { image: null, title: 'nobodyWon', tone: 'bg-surface border-surface-border' }
  }[room?.winner ?? 'draw'];
  const title = t(`gameOver.${result.title}`);
  const subtitle = t(`gameOver.${outcomeKey(room)}`, { name: jester?.name ?? '' });
  const survivors = winningSurvivors(room, players);
  // The same deck fits only while nobody has left
  const canRematch = (room?.deck ?? []).reduce((sum, item) => sum + item.count, 0) === players.length;

  useEffect(() => {
    try {
      confetti({
        particleCount: 100,
        spread: 70,
        origin: { y: 0.6 }
      });
      haptics.impact();
    } catch {}
  }, []);

  const handleRematch = async () => {
    haptics.impact();
    await startGame();
  };

  const handleResetToLobbyWithHaptics = async () => {
    haptics.impact();
    await resetToLobby();
  };

  return (
    <div className="max-w-3xl w-full mx-auto px-3 sm:px-4 py-2 sm:py-4 space-y-4 sm:space-y-5 animate-fade-in text-center pb-16 md:pb-6">
      {/* Victory Header (Sterile Flat Minimalist Style) */}
      <div
        className={`border rounded-2xl p-5 sm:p-7 shadow-flat space-y-2 text-slate-900 dark:text-slate-100 ${result.tone}`}
      >
        <div className="w-14 h-14 rounded-2xl mx-auto flex items-center justify-center overflow-hidden bg-surface border border-surface-border shadow-flat-sm">
          {result.image
            ? <img src={result.image} alt="" className="w-full h-full object-cover" />
            : <Skull className="w-7 h-7 text-slate-600 dark:text-slate-400" />}
        </div>

        <span className="text-[11px] sm:text-xs font-mono font-semibold tracking-widest uppercase text-slate-600 dark:text-slate-400 block">
          {t('gameOver.endedTag')}
        </span>

        <h2 className="font-gothic text-2xl sm:text-4xl font-bold text-slate-900 dark:text-slate-100">
          {title}
        </h2>

        <p className="text-[11px] sm:text-xs text-slate-600 dark:text-slate-400 max-w-md mx-auto leading-relaxed">
          {subtitle}
        </p>
        {survivors && (
          <p className="text-xs font-semibold text-amber-800 dark:text-amber-300">
            <span aria-hidden="true">🏮</span> {t('gameOver.survivorWon', { names: survivors })}
          </p>
        )}
      </div>

      <MyRecord />

      {/* Complete Roster & Real Identities (Responsive Mobile Grid) */}
      <div className="bg-surface border border-surface-border rounded-2xl p-4 sm:p-5 shadow-flat text-left space-y-3">
        <h3 className="font-gothic font-bold text-slate-900 dark:text-slate-100 text-sm sm:text-base flex items-center gap-2">
          <Trophy className="w-4 h-4 text-amber-700 dark:text-amber-400" />
          <span>{t('gameOver.allRolesTitle')}</span>
        </h3>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 sm:gap-3">
          {players.map((p) => {
            const roleDef = (p.role && ROLES[p.role]) ? ROLES[p.role] : ROLES.Villager;
            const TeamIcon = { evil: Skull, good: Shield, neutral: Drama }[roleDef.team];
            const localizedRoleName = t(`roles.${roleDef.id}.name`) || roleDef.name;

            return (
              <div
                key={p.id}
                className={`p-3 rounded-xl border flex items-center justify-between transition-all ${
                  {
                    evil: 'bg-rose-50 dark:bg-rose-950/15 border-rose-500/30',
                    good: 'bg-emerald-50 dark:bg-emerald-950/15 border-emerald-500/30',
                    neutral: 'bg-amber-50 dark:bg-amber-950/15 border-amber-500/30'
                  }[roleDef.team]
                }`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-surface border border-surface-border p-1 flex items-center justify-center overflow-hidden flex-shrink-0">
                    <img
                      src={roleDef.image}
                      alt={localizedRoleName}
                      className="w-full h-full object-contain"
                      onError={(e) => {
                        const target = e.target as HTMLElement;
                        target.style.display = 'none';
                        if (target.nextSibling) {
                          (target.nextSibling as HTMLElement).style.display = 'block';
                        }
                      }}
                    />
                    <span className="hidden text-lg">{roleDef.fallbackIcon}</span>
                  </div>
                  <div className="min-w-0">
                    <span className="text-xs sm:text-sm font-semibold text-slate-900 dark:text-slate-100 block truncate">{p.name}</span>
                    <span
                      className={`text-[10px] font-medium flex items-center gap-1 truncate ${
                        {
                          evil: 'text-rose-700 dark:text-rose-400',
                          good: 'text-emerald-700 dark:text-emerald-400',
                          neutral: 'text-amber-800 dark:text-amber-400'
                        }[roleDef.team]
                      }`}
                    >
                      <TeamIcon className="w-3 h-3 flex-shrink-0" />
                      <span className="truncate">{localizedRoleName}</span>
                    </span>
                  </div>
                </div>

                <span
                  className={`text-[10px] font-mono px-2 py-0.5 rounded-md flex-shrink-0 ml-2 border ${
                    p.is_alive
                      ? 'bg-emerald-100 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-400 border-emerald-500/30'
                      : 'bg-rose-100 dark:bg-rose-950/40 text-rose-700 dark:text-rose-400 border-rose-500/30'
                  }`}
                >
                  {p.is_alive ? t('gameOver.aliveBadge') : t('gameOver.deadBadge')}
                </span>
              </div>
            );
          })}
        </div>
      </div>

      <Awards />

      <MatchSummary />

      <ShareResult image={result.image} title={title} subtitle={subtitle} />

      {/* Host: rematch or back to the lobby */}
      {isHost ? (
        <div className="pt-2 max-w-md mx-auto space-y-2">
          {canRematch && (
            <button
              onClick={handleRematch}
              disabled={loading}
              className="w-full py-3.5 px-6 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 text-white font-gothic font-bold text-sm tracking-wider uppercase transition-all shadow-flat-sm flex items-center justify-center gap-2 active:scale-[0.98]"
            >
              {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <RotateCcw className="w-4 h-4" />}
              <span>{loading ? t('gameOver.loading') : t('gameOver.playAgainBtn')}</span>
            </button>
          )}
          <button
            onClick={handleResetToLobbyWithHaptics}
            disabled={loading}
            className="w-full touch-target py-3 px-6 rounded-xl bg-surface-light border border-surface-border hover:border-indigo-500/50 disabled:opacity-60 text-slate-700 dark:text-slate-300 font-semibold text-xs transition-all flex items-center justify-center gap-2 active:scale-[0.98]"
          >
            <DoorOpen className="w-4 h-4" />
            <span>{t('gameOver.lobbyBtn')}</span>
          </button>
        </div>
      ) : (
        <div className="p-3 rounded-xl bg-surface-light border border-surface-border text-xs text-slate-600 dark:text-slate-400">
          {t('gameOver.waitingHost')}
        </div>
      )}
    </div>
  );
}
