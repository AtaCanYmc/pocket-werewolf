import { BellRing } from 'lucide-react';
import PhoneSwitch from '@/components/common/PhoneSwitch';
import { useGame } from '@/context/GameContext';
import { useTranslation } from '@/context/LanguageContext';
import { haptics } from '@/utils/haptics';
import { setPlaysRoomSound, usePlaysRoomSound } from '@/utils/roomSound';

/** Chooses whether this phone plays the bell, the gong and the ending for the room. */
export default function RoomSoundSwitch() {
  const { room, isHost, soundEnabled, toggleSound } = useGame();
  const { t } = useTranslation();
  const isOn = usePlaysRoomSound(isHost) && soundEnabled;

  // Outside a room nobody knows yet who the host will be
  if (!room) return null;

  const toggle = () => {
    haptics.tap();
    setPlaysRoomSound(!isOn);
    if (!isOn && !soundEnabled) toggleSound();
  };

  return (
    <PhoneSwitch icon={BellRing} title={t('roomSound.title')} description={t('roomSound.desc')} isOn={isOn} onToggle={toggle} />
  );
}
