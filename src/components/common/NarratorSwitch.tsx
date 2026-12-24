import { AudioLines } from 'lucide-react';
import PhoneSwitch from '@/components/common/PhoneSwitch';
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
    <PhoneSwitch icon={AudioLines} title={t('narrator.title')} description={t('narrator.desc')} isOn={isOn} onToggle={toggle} />
  );
}
