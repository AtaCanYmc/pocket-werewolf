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
  const messages = (logs ?? []).filter(l => l.type === 'chat' && l.target_role !== 'Werewolf');
  const newest = messages.at(-1)?.id;
  const [isOpen, setIsOpen] = useState<boolean>(false);
  const [seen, setSeen] = useState(newest);
  // Not the number of messages, as the database sends only the last ones
  const unread = messages.length - 1 - messages.findIndex(l => l.id === seen);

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
            setSeen(newest);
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
