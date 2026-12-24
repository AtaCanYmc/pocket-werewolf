import { useGame } from '@/context/GameContext';
import { useTranslation } from '@/context/LanguageContext';
import Sign from '@/woodcut/Sign';

/** Tells a player whom Cupid linked them to. Only the two lovers know. */
export default function LoverNote() {
  const { room, players, me } = useGame();
  const { t } = useTranslation();
  const lover = players.find(p => p.id === me?.lover_id);

  if (!lover?.is_alive || !me?.is_alive || room?.status === 'ended') return null;

  return (
    <aside className="px-5 mb-3">
      <p className="flex gap-3 font-bold"><Sign name="cupid_link" />{t('lover.note', { player: lover.name })}</p>
    </aside>
  );
}
