import NarratorSwitch from '@/components/common/NarratorSwitch';
import PaceSettings from '@/components/lobby/PaceSettings';
import RoomPassword from '@/components/lobby/RoomPassword';
import { useGame } from '@/context/GameContext';
import { useTranslation } from '@/context/LanguageContext';
import { haptics } from '@/utils/haptics';
import Sheet from '@/woodcut/Sheet';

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
    { key: 'villageEvents', isOn: Boolean(settings?.villageEvents), text: 'settingEvents' }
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
          <button
            key={key}
            type="button"
            role="switch"
            aria-checked={isOn}
            className="woodcut-line"
            disabled={!isHost}
            onClick={() => {
              haptics.tap();
              updateSettings({ [key]: !isOn });
            }}
          >
            <span className="min-w-0 py-2">
              <span className="block">{t(`lobby.${text}`)}</span>
              <span className="block text-base font-normal">{t(`lobby.${text}Desc`)}</span>
            </span>
            <strong className="ml-auto flex-none">{t(isOn ? 'lobby.settingOn' : 'lobby.settingOff')}</strong>
          </button>
        ))}
      </div>
      <div className="woodcut-recut space-y-5">
        <PaceSettings />
        <RoomPassword />
        <NarratorSwitch />
      </div>
    </Sheet>
  );
}
