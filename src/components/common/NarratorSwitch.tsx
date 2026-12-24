import { AudioLines } from 'lucide-react';
import { useGame } from '@/context/GameContext';
import { useTranslation } from '@/context/LanguageContext';
import { haptics } from '@/utils/haptics';
import { narrator, useNarratorEnabled } from '@/utils/narrator';

/** Turns the spoken narrator on or off, on this phone only. */
export default function NarratorSwitch() {
  const { soundEnabled, toggleSound } = useGame();
  const { t, language } = useTranslation();
  const isOn = useNarratorEnabled() && soundEnabled;

  if (!narrator.supported) return null;

  const toggle = () => {
    haptics.tap();
    narrator.setEnabled(!isOn);
    if (isOn) return;
    if (!soundEnabled) toggleSound();
    narrator.speak(t('narrator.sample'), language);
  };

  return (
    <button
      type="button"
      role="switch"
      aria-checked={isOn}
      onClick={toggle}
      className={`touch-target w-full p-3 rounded-xl border text-left flex items-start gap-3 transition-colors hover:border-indigo-400/60 ${
        isOn
          ? 'bg-indigo-500/10 dark:bg-indigo-950/25 border-indigo-500/60'
          : 'bg-surface-light border-surface-border'
      }`}
    >
      <AudioLines className="w-4 h-4 mt-0.5 flex-shrink-0 text-indigo-700 dark:text-indigo-400" aria-hidden="true" />
      <span className="flex-1 min-w-0">
        <span className="block text-xs font-semibold text-slate-900 dark:text-slate-100">{t('narrator.title')}</span>
        <span className="block text-[11px] mt-0.5 leading-snug text-slate-600 dark:text-slate-400">{t('narrator.desc')}</span>
      </span>
      <span
        className={`px-2 py-0.5 rounded-full text-[10px] font-mono font-bold flex-shrink-0 border ${
          isOn
            ? 'bg-emerald-500/20 text-emerald-800 dark:text-emerald-300 border-emerald-500/30'
            : 'bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-400 border-slate-700'
        }`}
      >
        {t(isOn ? 'lobby.settingOn' : 'lobby.settingOff')}
      </span>
    </button>
  );
}
