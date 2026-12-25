import { useState } from 'react';
import { StoryLines } from '@/components/game/MatchReplay';
import { useGame } from '@/context/GameContext';
import { useTranslation } from '@/context/LanguageContext';
import { haptics } from '@/utils/haptics';
import { tellStory } from '@/utils/matchStory';
import Sheet from '@/woodcut/Sheet';

/** Who voted for whom in the earlier rounds and what came of it, the last round first. Not after secret votes. */
export default function VotesSoFar() {
  const { room, players, votes, logs } = useGame();
  const { t } = useTranslation();
  const [isOpen, setIsOpen] = useState(false);
  if (!room || room.settings?.anonymousVoting) return null;

  const earlier = votes.filter(vote => vote.round < room.round);
  if (earlier.length === 0) return null;
  // Only what everyone saw: no night actions
  const steps = tellStory({ players, nightActions: [], votes: earlier, logs }, t)
    .filter(step => step.round < room.round && (step.part === 'vote' || step.part === 'verdict'));
  const rounds = [...new Set(steps.map(step => step.round))].reverse();

  return (
    <div className="woodcut-hint">
      <button
        type="button"
        onClick={() => {
          haptics.tap();
          setIsOpen(true);
        }}
      >
        {t('day.votesSoFar')}
      </button>
      {isOpen && (
        <Sheet title={t('day.votesSoFar')} onClose={() => setIsOpen(false)}>
          {/* Nothing in here can have the focus, so the list itself takes it: the arrow keys scroll it */}
          <section className="woodcut-story" aria-label={t('day.votesSoFar')} tabIndex={0}>
            <ol>
              {rounds.map(round => (
                <li key={round}>
                  <h3>{t('summary.round', { round })}</h3>
                  <StoryLines lines={steps.filter(step => step.round === round).flatMap(step => step.lines)} />
                </li>
              ))}
            </ol>
          </section>
        </Sheet>
      )}
    </div>
  );
}
