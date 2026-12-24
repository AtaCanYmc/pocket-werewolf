import { useState } from 'react';
import { useGame } from '@/context/GameContext';
import { useTranslation } from '@/context/LanguageContext';
import { nightFeedback } from '@/utils/nightFeedback';
import { Choice, Lines } from '@/woodcut/Lines';

/** Cupid's choice of two lovers, in the first night. */
export default function CupidPanel() {
  const { room, players, me, nightActions, linkLovers } = useGame();
  const { t } = useTranslation();
  const mine = nightActions.filter(a => a.actor_id === me?.id && a.round === room?.round);
  const linked = mine.flatMap(a => a.target_id ?? []);
  const hasPassed = mine.length > 0 && linked.length === 0;
  const [chosen, setChosen] = useState<string[]>(linked);

  if (!me) return null;

  const living = players.filter(p => p.is_alive);
  const nameOf = (id: string) => players.find(p => p.id === id)?.name ?? '?';
  const isSaved = linked.length === 2 && chosen.length === 2 && chosen.every(id => linked.includes(id));

  const toggle = (id: string) => {
    nightFeedback();
    // A third choice replaces the older of the two
    setChosen(ids => (ids.includes(id) ? ids.filter(other => other !== id) : [...ids.slice(-1), id]));
  };
  const link = () => {
    nightFeedback();
    linkLovers(chosen[0], chosen[1]);
  };
  const pass = () => {
    nightFeedback();
    setChosen([]);
    linkLovers(null, null);
  };

  return (
    <>
      <p role="status" className="woodcut-ask">
        {isSaved ? t('night.cupidLinked', { first: nameOf(linked[0]), second: nameOf(linked[1]) }) : t('night.cupidSubtitle')}
      </p>
      <Lines count={living.length + 2} label={t('lobby.players')}>
        {living.map(p => (
          <Choice key={p.id} head={p} label={p.name} isChosen={chosen.includes(p.id)} onChoose={() => toggle(p.id)}>
            {p.id === me.id && <span className="woodcut-tag">{t('lobby.you')}</span>}
          </Choice>
        ))}
        <button type="button" className="woodcut-line" disabled={chosen.length !== 2 || isSaved} onClick={link}>
          <span className="woodcut-head" />
          {t('night.cupidLinkBtn')}
        </button>
        <Choice label={t('night.skipActionTitle')} isChosen={hasPassed} onChoose={pass} />
      </Lines>
    </>
  );
}
