import { useState } from 'react';
import MatchReplay, { StoryLines } from '@/components/game/MatchReplay';
import { useGame } from '@/context/GameContext';
import { useTranslation } from '@/context/LanguageContext';
import { haptics } from '@/utils/haptics';
import { tellStory } from '@/utils/matchStory';

/** What happened in each round of a finished game: the secret night actions and who voted for whom. */
export default function MatchSummary() {
  const { room, players, nightActions, votes, logs } = useGame();
  const { t } = useTranslation();
  const [isReplaying, setIsReplaying] = useState(false);

  const steps = tellStory({ players, nightActions, votes: room?.settings?.anonymousVoting ? [] : votes, logs }, t);
  if (steps.length === 0) return null;

  return (
    <section className="woodcut-story">
      <h3 className="woodcut-subtitle">{t('summary.title')}</h3>
      <button
        type="button"
        className="woodcut-button"
        onClick={() => {
          haptics.tap();
          setIsReplaying(true);
        }}
      >
        {t('replay.open')}
      </button>
      <ol>
        {[...new Set(steps.map(step => step.round))].map(round => (
          <li key={round}>
            <h4>{t('summary.round', { round })}</h4>
            <StoryLines lines={steps.filter(step => step.round === round).flatMap(step => step.lines)} />
          </li>
        ))}
      </ol>
      {isReplaying && <MatchReplay steps={steps} onClose={() => setIsReplaying(false)} />}
    </section>
  );
}
