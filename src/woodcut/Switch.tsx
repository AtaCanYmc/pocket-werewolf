import { useTranslation } from '@/context/LanguageContext';

interface SwitchProps {
  title: string;
  description?: string;
  isOn: boolean;
  disabled?: boolean;
  onToggle: () => void;
}

/** A line that is on or off, and says so in words. */
export default function Switch({ title, description, isOn, disabled, onToggle }: SwitchProps) {
  const { t } = useTranslation();
  return (
    <button type="button" role="switch" aria-checked={isOn} className="woodcut-line" disabled={disabled} onClick={onToggle}>
      <span className="min-w-0 py-2">
        <span className="block">{title}</span>
        {description && <span className="block text-base font-normal">{description}</span>}
      </span>
      <strong className="ml-auto flex-none">{t(isOn ? 'lobby.settingOn' : 'lobby.settingOff')}</strong>
    </button>
  );
}
