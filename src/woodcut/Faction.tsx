import { useTranslation } from '@/context/LanguageContext';
import { Team } from '@/types/game';
import { FACTION_MARKS } from '@/woodcut/cuts';

export default function Faction({ team }: { team: Team }) {
  const { t } = useTranslation();
  return (
    <span className="woodcut-faction">
      <svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d={FACTION_MARKS[team]} /></svg>
      {t(`lobby.${team}Team`)}
    </span>
  );
}
