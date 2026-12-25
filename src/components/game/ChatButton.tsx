import { useState } from 'react';
import QuickPhrases from '@/components/game/QuickPhrases';
import TownChat from '@/components/game/TownChat';
import { useGame } from '@/context/GameContext';
import { useTranslation } from '@/context/LanguageContext';
import { haptics } from '@/utils/haptics';
import Sheet from '@/woodcut/Sheet';

/** Opens the village's conversation, and says how many messages came in since it was last open. */
export default function ChatButton() {
  const { logs } = useGame();
  const { t } = useTranslation();
  const count = (logs ?? []).filter(l => l.type === 'chat' && l.target_role !== 'Werewolf').length;
  const [isOpen, setIsOpen] = useState<boolean>(false);
  const [seen, setSeen] = useState<number>(count);
  const unread = count - seen;

  return (
    <>
      <button
        type="button"
        className="woodcut-button"
        onClick={() => {
          haptics.tap();
          setIsOpen(true);
        }}
      >
        {t('voting.chatBtn')}{unread > 0 && ` (${unread})`}
      </button>
      {isOpen && (
        <Sheet
          title={t('voting.chatBtn')}
          onClose={() => {
            setSeen(count);
            setIsOpen(false);
          }}
        >
          <div className="woodcut-recut woodcut-chat"><TownChat /></div>
          <QuickPhrases />
        </Sheet>
      )}
    </>
  );
}
