import { useState } from 'react';
import { rulesOf } from '@/config/houseRules';
import { Scenario, SCENARIOS } from '@/config/scenarios';
import { useGame } from '@/context/GameContext';
import { useTranslation } from '@/context/LanguageContext';
import { haptics } from '@/utils/haptics';
import { sizeOf } from '@/utils/savedDecks';

/** Ready-made evenings for the host: a deck and its rules in one tap. */
export default function Scenarios({ chosen }: { chosen?: Scenario }) {
  const { updateDeck, updateSettings } = useGame();
  const { t } = useTranslation();
  const [isOpen, setIsOpen] = useState<boolean>(false);

  return (
    <div className="woodcut-register">
      <button
        type="button"
        className="woodcut-line"
        aria-expanded={isOpen}
        onClick={() => {
          haptics.tap();
          setIsOpen(!isOpen);
        }}
      >
        {t('scenarios.title')}
        <span className="ml-auto" aria-hidden="true">{isOpen ? '−' : '+'}</span>
      </button>
      {isOpen && SCENARIOS.map(scenario => (
        <button
          key={scenario.id}
          type="button"
          className="woodcut-line"
          aria-pressed={scenario === chosen}
          onClick={() => {
            haptics.selection();
            updateDeck(scenario.deck);
            updateSettings(rulesOf(scenario.rules));
            setIsOpen(false);
          }}
        >
          <span className="min-w-0 py-2">
            <span className="block">{t(`scenarios.${scenario.id}`)} ({sizeOf(scenario.deck)})</span>
            <span className="block text-base font-normal">{t(`scenarios.${scenario.id}Story`)}</span>
          </span>
        </button>
      ))}
    </div>
  );
}
