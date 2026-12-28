import NarratorSwitch from '@/components/common/NarratorSwitch';
import PaceSettings from '@/components/lobby/PaceSettings';
import RoomPassword from '@/components/lobby/RoomPassword';
import { HOUSE_RULES, rulesOf } from '@/config/houseRules';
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
  const rules = rulesOf(settings);

  return (
    <Sheet title={t('lobby.settingsTitle')} onClose={onClose}>
      <div className="woodcut-rules">
        <div>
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
            {HOUSE_RULES.map(({ key, text }) => (
              <Switch
                key={key}
                title={t(`lobby.${text}`)}
                description={t(`lobby.${text}Desc`)}
                isOn={rules[key]}
                disabled={!isHost}
                onToggle={() => {
                  haptics.tap();
                  updateSettings({ [key]: !rules[key] });
                }}
              />
            ))}
            <Switch
              title={t('lobby.settingAllowAi')}
              description={t('lobby.settingAllowAiDesc')}
              isOn={Boolean(settings?.allowAi)}
              disabled={!isHost}
              onToggle={() => {
                haptics.tap();
                updateSettings({ allowAi: !settings?.allowAi });
              }}
            />
          </div>
        </div>
        <div>
          <div className="woodcut-recut space-y-5">
            <PaceSettings />
            <RoomPassword />
          </div>
          <div className="woodcut-register"><NarratorSwitch /></div>
        </div>
      </div>
    </Sheet>
  );
}
