import React from 'react';
import { PACES, PACE_IDS, TIME_CHOICES, paceOf } from '@/config/pace';
import { useGame } from '@/context/GameContext';
import { useTranslation } from '@/context/LanguageContext';
import { haptics } from '@/utils/haptics';

/** How long each phase takes: a preset, or a time for each one. */
export default function PaceSettings() {
  const { room, isHost, updateSettings } = useGame();
  const { t, language } = useTranslation();
  if (!room) return null;

  const pace = paceOf(room.settings);
  const inWords = (seconds: number) => {
    if (seconds === 0) return t('lobby.pace_off');
    const [value, unit] = seconds >= 120 && seconds % 60 === 0 ? [seconds / 60, 'minute'] : [seconds, 'second'];
    return new Intl.NumberFormat(language, { style: 'unit', unit, unitDisplay: 'long' }).format(value);
  };

  return (
    <fieldset disabled={!isHost} className="space-y-2">
      <legend className="text-xs font-semibold text-slate-900 dark:text-slate-100">{t('lobby.paceTitle')}</legend>
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
        {PACE_IDS.map(id => (
          <button
            key={id}
            type="button"
            aria-pressed={pace === id}
            onClick={() => {
              haptics.tap();
              updateSettings(PACES[id]);
            }}
            className={`touch-target p-2.5 rounded-xl border text-left transition-colors ${
              pace === id
                ? 'bg-indigo-500/10 dark:bg-indigo-950/25 border-indigo-500/60 text-slate-900 dark:text-slate-100'
                : 'bg-surface-light border-surface-border text-slate-600 dark:text-slate-400'
            } ${isHost ? 'hover:border-indigo-400/60' : 'cursor-default'}`}
          >
            <span className="text-xs font-semibold block">{t(`lobby.pace_${id}`)}</span>
            <span className="text-[11px] block mt-0.5 leading-snug">
              {id === 'off' ? t('lobby.paceOffDesc') : t('lobby.paceDesc', {
                night: PACES[id].nightDuration,
                day: (PACES[id].dayDuration / 60).toLocaleString(language),
                voting: PACES[id].votingDuration
              })}
            </span>
          </button>
        ))}
      </div>

      {/* Guests need this only to see times that no preset shows */}
      {(isHost || !pace) && (
        <div className="grid grid-cols-3 gap-2">
          {TIME_CHOICES.map(({ setting, label, seconds }) => {
            const current = room.settings?.[setting] ?? 0;
            return (
              <label key={setting} className="text-[11px] text-slate-600 dark:text-slate-400">
                {t(label)}
                <select
                  value={current}
                  onChange={event => {
                    haptics.tap();
                    updateSettings({ [setting]: Number(event.target.value) });
                  }}
                  className="touch-target mt-1 w-full px-2 rounded-xl bg-surface-light border border-surface-border text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:border-indigo-500"
                >
                  {[...new Set([...seconds, current])].sort((a, b) => (a || Infinity) - (b || Infinity)).map(value => (
                    <option key={value} value={value}>{inWords(value)}</option>
                  ))}
                </select>
              </label>
            );
          })}
        </div>
      )}
      <p className="text-[11px] text-slate-600 dark:text-slate-400">{t('lobby.paceHint')}</p>
    </fieldset>
  );
}
