import { useTranslation } from '@/context/LanguageContext';
import { GameMode, RoleDeckItem } from '@/types/game';
import { judgeDeck, needsMoreNights } from '@/utils/deckBalance';
import Sign from '@/woodcut/Sign';

const SIGNS = { wolves: 'evil', balanced: 'scale', village: 'good' } as const;

/** Says which side a deck favors, judged from simulated games. */
export default function DeckVerdict({ deck, mode }: { deck: RoleDeckItem[]; mode?: GameMode }) {
  const { t } = useTranslation();
  if (needsMoreNights(deck, mode)) {
    return <p role="status" className="mb-3 flex items-center gap-3 font-bold"><Sign name="serial_kill" />{t('errors.killerOneNight')}</p>;
  }
  const verdict = judgeDeck(deck, mode);
  if (!verdict) return null;

  return (
    <div className="mb-3">
      <p role="status" className="flex items-center gap-3 font-bold"><Sign name={SIGNS[verdict]} />{t(`deckBalance.${verdict}`)}</p>
      <p className="text-base">{t('deckBalance.hint')}</p>
    </div>
  );
}
