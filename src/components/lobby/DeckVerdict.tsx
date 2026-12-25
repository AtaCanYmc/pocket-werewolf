import { middleCount } from '@/config/houseRules';
import { useTranslation } from '@/context/LanguageContext';
import { RoleDeckItem, RoomSettings } from '@/types/game';
import { judgeDeck, needsMoreNights } from '@/utils/deckBalance';
import Sign from '@/woodcut/Sign';

const SIGNS = { wolves: 'evil', balanced: 'scale', village: 'good' } as const;

/** Says which side a deck favors, judged from simulated games. */
export default function DeckVerdict({ deck, settings }: { deck: RoleDeckItem[]; settings?: RoomSettings }) {
  const { t } = useTranslation();
  const mode = settings?.mode;
  if (needsMoreNights(deck, mode)) {
    return <p role="status" className="mb-3 flex items-center gap-3 font-bold"><Sign name="serial_kill" />{t('errors.moreNights')}</p>;
  }
  // Those games had nothing in the middle
  const verdict = middleCount(settings) > 0 ? null : judgeDeck(deck, mode);
  if (!verdict) return null;

  return (
    <div className="mb-3">
      <p role="status" className="flex items-center gap-3 font-bold"><Sign name={SIGNS[verdict]} />{t(`deckBalance.${verdict}`)}</p>
      <p className="text-base">{t('deckBalance.hint')}</p>
    </div>
  );
}
