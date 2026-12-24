import { useTranslation } from '@/context/LanguageContext';
import { Team } from '@/types/game';

/** A tooth for the pack, a roof for the village, a bell for those who play alone */
const MARKS: Record<Team, string> = {
  evil: 'M3 3H21L12 22Z',
  good: 'M12 2L23 13H19V22H5V13H1Z',
  neutral: 'M12 1L14 4Q20 6 20 13L22 18H2L4 13Q4 6 10 4ZM9 20H15L12 23Z'
};

export default function Faction({ team }: { team: Team }) {
  const { t } = useTranslation();
  return (
    <span className="woodcut-faction">
      <svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d={MARKS[team]} /></svg>
      {t(`lobby.${team}Team`)}
    </span>
  );
}
