import { useEffect, useState } from 'react';
import { useGame } from '@/context/GameContext';
import { useTranslation } from '@/context/LanguageContext';
import { haptics } from '@/utils/haptics';

/** With the house rule of speaking turns: who has the word, and who is next. The clock at the top shows the time left. */
export default function SpeakingTurn() {
  const { room, players, me, isHost, endTurn } = useGame();
  const { t } = useTranslation();
  // The turn that the database has not ended yet
  const [ending, setEnding] = useState<string | null>(null);

  const [speaker, next] = room?.status === 'day'
    ? (room.settings?.speakers ?? []).flatMap(id => players.find(p => p.id === id) ?? [])
    : [];
  const isMine = speaker !== undefined && speaker.id === me?.id;

  useEffect(() => {
    if (isMine) haptics.impact();
  }, [isMine]);

  if (!speaker) return null;
  return (
    <div className="woodcut-turn">
      <p className="woodcut-ask" role="status">
        <strong>{isMine ? t('turn.yours') : t('turn.others', { player: speaker.name })}</strong>
        {next && <> {t('turn.next', { player: next.name })}</>}
      </p>
      {(isMine || isHost) && (
        <button
          type="button"
          className="woodcut-button"
          disabled={ending === speaker.id}
          onClick={async () => {
            haptics.tap();
            setEnding(speaker.id);
            await endTurn(speaker.id);
            setEnding(null);
          }}
        >
          {t(isMine ? 'turn.done' : 'turn.skip')}
        </button>
      )}
    </div>
  );
}
