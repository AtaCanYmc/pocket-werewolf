import { FormEvent, useState } from 'react';
import { useGame } from '@/context/GameContext';
import { useTranslation } from '@/context/LanguageContext';
import { haptics } from '@/utils/haptics';
import Head from '@/woodcut/Head';
import { PageBody } from '@/woodcut/Page';

/** The database cuts off what is longer. */
const MAX_LENGTH = 140;

/** The village has decided, and the condemned may say one sentence. The host or the clock ends it. */
export default function LastWord({ condemnedId }: { condemnedId: string }) {
  const { room, players, me, isHost, logs, sayLastWord, resolveVoting, loading } = useGame();
  const { t } = useTranslation();
  const [words, setWords] = useState<string>('');
  const [isSending, setIsSending] = useState<boolean>(false);

  const condemned = players.find(p => p.id === condemnedId);
  if (!room || !condemned) return null;

  const said = logs?.find(l => l.event?.key === 'lastWord' && l.round === room.round)?.event?.words;
  const isMe = condemnedId === me?.id;

  const say = async (e: FormEvent) => {
    e.preventDefault();
    if (!words.trim() || isSending) return;
    haptics.impact();
    setIsSending(true);
    await sayLastWord(words.trim());
    setIsSending(false);
  };

  return (
    <PageBody
      actions={isHost && (
        <button
          type="button"
          className="woodcut-button"
          data-main={said !== undefined || undefined}
          disabled={loading}
          onClick={() => {
            haptics.impact();
            resolveVoting();
          }}
        >
          {t('lastWord.execute')}
        </button>
      )}
    >
      <h2 className="woodcut-title">{t('lastWord.title')}</h2>
      <p className="woodcut-ask">{t(isMe ? 'lastWord.yours' : 'lastWord.others', { player: condemned.name })}</p>
      <div className="woodcut-condemned"><Head id={condemned.id} avatar={condemned.avatar} isAlive /></div>
      <div role="status">{said !== undefined && <blockquote className="woodcut-quote">“{said}”</blockquote>}</div>
      {isMe && said === undefined && (
        <form onSubmit={say} className="woodcut-form">
          <label htmlFor="last-word">{t('lastWord.label')}</label>
          <input
            id="last-word"
            value={words}
            onChange={e => setWords(e.target.value)}
            maxLength={MAX_LENGTH}
            autoComplete="off"
            className="woodcut-input"
          />
          <button type="submit" className="woodcut-button" data-main disabled={!words.trim() || isSending}>{t('lastWord.say')}</button>
        </form>
      )}
    </PageBody>
  );
}
