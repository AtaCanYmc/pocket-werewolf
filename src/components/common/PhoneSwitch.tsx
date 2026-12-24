import { LucideIcon } from 'lucide-react';
import { useTranslation } from '@/context/LanguageContext';

interface PhoneSwitchProps {
  icon: LucideIcon;
  title: string;
  description: string;
  isOn: boolean;
  onToggle: () => void;
}

/** A setting of this phone only, not of the room. */
export default function PhoneSwitch({ icon: Icon, title, description, isOn, onToggle }: PhoneSwitchProps) {
  const { t } = useTranslation();
  return (
    <button
      type="button"
      role="switch"
      aria-checked={isOn}
      onClick={onToggle}
      className={`touch-target w-full p-3 rounded-xl border text-left flex items-start gap-3 transition-colors hover:border-indigo-400/60 ${
        isOn
          ? 'bg-indigo-500/10 dark:bg-indigo-950/25 border-indigo-500/60'
          : 'bg-surface-light border-surface-border'
      }`}
    >
      <Icon className="w-4 h-4 mt-0.5 flex-shrink-0 text-indigo-700 dark:text-indigo-400" aria-hidden="true" />
      <span className="flex-1 min-w-0">
        <span className="block text-xs font-semibold text-slate-900 dark:text-slate-100">{title}</span>
        <span className="block text-[11px] mt-0.5 leading-snug text-slate-600 dark:text-slate-400">{description}</span>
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
