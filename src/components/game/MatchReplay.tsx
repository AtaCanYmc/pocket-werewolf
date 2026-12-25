import { useState } from 'react';
import { useGame } from '@/context/GameContext';
import { useTranslation } from '@/context/LanguageContext';
import { Player } from '@/types/game';
import { haptics } from '@/utils/haptics';
import { StoryLine, StoryStep } from '@/utils/matchStory';
import Head from '@/woodcut/Head';
import Sheet from '@/woodcut/Sheet';
import Sign from '@/woodcut/Sign';

interface ReplayProps {
  steps: StoryStep[];
  onClose: () => void;
}

export function StoryLines({ lines }: { lines: StoryLine[] }) {
  return (
    <ul>
      {lines.map(({ key, sign, text }) => sign
        ? <li key={key}><Sign name={sign} /><span>{text}</span></li>
        : <li key={key} className="woodcut-outcome">{text}</li>)}
    </ul>
  );
}

/** Goes through a finished game step by step, with the whole village and all roles in view. */
export default function MatchReplay({ steps, onClose }: ReplayProps) {
  const { players } = useGame();
  const { t } = useTranslation();
  const [index, setIndex] = useState(0);
  const step = steps[index];
  const isLast = index === steps.length - 1;
  const deadSoFar = new Set(steps.slice(0, index + 1).flatMap(s => s.dead));

  const turnedSoFar = steps.slice(0, index + 1).flatMap(s => s.turned);
  const roleOf = (p: Player) => p.turned_from && !turnedSoFar.includes(p.id) ? p.turned_from : p.role;

  const goTo = (next: number) => () => {
    haptics.tap();
    setIndex(next);
  };

  return (
    <Sheet
      title={t('replay.title')}
      onClose={onClose}
      actions={(
        <div className="woodcut-pair">
          <button type="button" className="woodcut-button" disabled={index === 0} onClick={goTo(index - 1)}>{t('replay.back')}</button>
          <button type="button" className="woodcut-button" data-main onClick={goTo(isLast ? 0 : index + 1)}>
            {t(isLast ? 'replay.restart' : 'replay.next')}
          </button>
        </div>
      )}
    >
      <div className="woodcut-story" role="status">
        <h3 className="woodcut-subtitle">{t(`replay.${step.part}`, { round: step.round })}</h3>
        <p>{t('replay.step', { step: index + 1, total: steps.length })}</p>
        <StoryLines lines={step.lines} />
      </div>
      <ul className="woodcut-tv-people woodcut-replay" aria-label={t('spectator.players')}>
        {players.map(p => (
          <li key={p.id} data-dying={step.dead.includes(p.id) || undefined}>
            <Head id={p.id} avatar={p.avatar} isAlive={!deadSoFar.has(p.id)} />
            <span className="woodcut-tv-name">{p.name}{deadSoFar.has(p.id) && <span className="sr-only"> ({t('gameOver.deadBadge')})</span>}</span>
            {roleOf(p) && <span>{t(`roles.${roleOf(p)}.name`)}</span>}
            {/* What the lines above say, at the head it happened to */}
            <span className="woodcut-replay-signs">
              {step.lines.map(line => line.sign && line.targetId === p.id && <Sign key={line.key} name={line.sign} />)}
            </span>
          </li>
        ))}
      </ul>
    </Sheet>
  );
}
