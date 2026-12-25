import { useRef, useState } from 'react';
import { useGame } from '@/context/GameContext';
import { useTranslation } from '@/context/LanguageContext';
import { Phrase, PHRASES } from '@/services/chatService';
import { haptics } from '@/utils/haptics';
import Head from '@/woodcut/Head';

/** Sentences to tap instead of typing: first what to say, then about whom. */
export default function QuickPhrases() {
  const { players, me, sayPhrase } = useGame();
  const { t } = useTranslation();
  const [phrase, setPhrase] = useState<Phrase | null>(null);
  const section = useRef<HTMLElement>(null);
  const [isSaying, setIsSaying] = useState<boolean>(false);

  if (!me?.is_alive) return null;

  const say = async (playerId: string) => {
    if (!phrase) return;
    haptics.selection();
    setIsSaying(true);
    if (await sayPhrase(phrase, playerId)) {
      setPhrase(null);
      // Back to the chat, where it now stands
      section.current?.previousElementSibling?.scrollIntoView?.({ block: 'start' });
    }
    setIsSaying(false);
  };

  return (
    <section ref={section} aria-label={t('chat.phrases')}>
      <h3 className="woodcut-ask">{t('chat.phrases')}</h3>
      <div className="woodcut-register">
        {PHRASES.map(key => (
          <button
            key={key}
            type="button"
            className="woodcut-line"
            aria-expanded={phrase === key}
            onClick={() => {
              haptics.tap();
              setPhrase(phrase === key ? null : key);
            }}
          >
            {t(`events.${key}`, { player: '…' })}
          </button>
        )).flatMap((button, i) => PHRASES[i] !== phrase ? [button] : [button, (
          <div key="about" role="group" aria-label={t('chat.phraseAbout')} className="woodcut-about">
            {players.filter(p => p.is_alive && p.id !== me.id).map(p => (
              <button key={p.id} type="button" className="woodcut-line" disabled={isSaying} onClick={() => say(p.id)}>
                <Head id={p.id} avatar={p.avatar} isAlive />
                <span className="woodcut-who">{p.name}</span>
              </button>
            ))}
          </div>
        )])}
      </div>
      <p className="woodcut-hint">{t('chat.phraseHint')}</p>
    </section>
  );
}
