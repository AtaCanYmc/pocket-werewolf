import NarratorSwitch from '@/components/common/NarratorSwitch';
import PaceSettings from '@/components/lobby/PaceSettings';
import RoomPassword from '@/components/lobby/RoomPassword';
import { useGame } from '@/context/GameContext';
import { useTranslation } from '@/context/LanguageContext';
import { haptics } from '@/utils/haptics';
import Sheet from '@/woodcut/Sheet';
import Switch from '@/woodcut/Switch';

/** The house rules. The host sets them, everyone may read them. */
export default function RulesSheet({ onClose }: { onClose: () => void }) {
  const { room, isHost, updateSettings } = useGame();
  const { t } = useTranslation();
  if (!room) return null;

  const settings = room.settings;
  const rules = [
    { key: 'revealRoleOnDeath', isOn: settings?.revealRoleOnDeath !== false, text: 'settingRevealRole' },
    { key: 'allowSelfProtect', isOn: settings?.allowSelfProtect !== false, text: 'settingSelfProtect' },
    { key: 'anonymousVoting', isOn: Boolean(settings?.anonymousVoting), text: 'settingAnonVoting' },
    { key: 'calmFirstNight', isOn: Boolean(settings?.calmFirstNight), text: 'settingCalmNight' },
    { key: 'runoffVote', isOn: Boolean(settings?.runoffVote), text: 'settingRunoff' },
    { key: 'villageEvents', isOn: Boolean(settings?.villageEvents), text: 'settingEvents' },
    { key: 'nightEvents', isOn: Boolean(settings?.nightEvents), text: 'settingNightEvents' }
  ];

  return (
    <Sheet title={t('lobby.settingsTitle')} onClose={onClose}>
      <fieldset className="woodcut-choices" disabled={!isHost}>
        <legend>{t('lobby.modeTitle')}</legend>
        {(['classic', 'one_night'] as const).map(mode => (
          <button
            key={mode}
            type="button"
            aria-pressed={(settings?.mode ?? 'classic') === mode}
            onClick={() => {
              haptics.tap();
              updateSettings({ mode });
            }}
          >
            <strong>{t(`lobby.mode_${mode}`)}</strong>
            <span>{t(`lobby.modeDesc_${mode}`)}</span>
          </button>
        ))}
      </fieldset>
      <div className="woodcut-register">
        {rules.map(({ key, isOn, text }) => (
          <Switch
            key={key}
            title={t(`lobby.${text}`)}
            description={t(`lobby.${text}Desc`)}
            isOn={isOn}
            disabled={!isHost}
            onToggle={() => {
              haptics.tap();
              updateSettings({ [key]: !isOn });
            }}
          />
        ))}
      </div>
      <div className="woodcut-recut space-y-5">
        <PaceSettings />
        <RoomPassword />
      </div>
      <div className="woodcut-register"><NarratorSwitch /></div>
    </Sheet>
  );
}
