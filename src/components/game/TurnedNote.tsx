import { useGame } from '@/context/GameContext';
import { useTranslation } from '@/context/LanguageContext';
import Sign from '@/woodcut/Sign';

/** Tells a player that an Alpha Wolf turned them. Besides them only the pack can know. */
export default function TurnedNote() {
  const { room, me } = useGame();
  const { t } = useTranslation();

  if (!me?.turned_from || !me.is_alive || room?.status === 'ended') return null;

  return (
    <aside className="px-5 mb-3">
      <p className="flex gap-3 font-bold"><Sign name="alpha_turn" />{t('turned.note')}</p>
    </aside>
  );
}
