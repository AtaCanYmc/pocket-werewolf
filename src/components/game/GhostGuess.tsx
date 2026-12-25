import { useState } from 'react';
import ChoiceSheet from '@/components/game/ChoiceSheet';
import { useGame } from '@/context/GameContext';
import { useTranslation } from '@/context/LanguageContext';
import { foresawVictim } from '@/utils/ghostGuesses';
import { haptics } from '@/utils/haptics';
import { Choice, Lines } from '@/woodcut/Lines';

/** At night the dead guess whom the wolves will take. Tapping the guess again takes it back. */
export function GhostVictim() {
  const { room, players, me, nightActions, guessAsGhost } = useGame();
  const { t } = useTranslation();
  // The guess that the database has not answered yet
  const [sending, setSending] = useState<string | null>(null);
  if (!room || !me || me.is_alive) return null;

  const living = players.filter(p => p.is_alive);
  const guess = nightActions.find(a => a.actor_id === me.id && a.round === room.round && a.action_type === 'ghost_victim');
  const choose = async (targetId: string) => {
    if (sending !== null) return;
    haptics.selection();
    setSending(targetId);
    await guessAsGhost('ghost_victim', guess?.target_id === targetId ? null : targetId);
    setSending(null);
  };

  return (
    <>
      <p className="woodcut-ask">{t('night.deadSubtitle')}</p>
      <Lines count={living.length} label={t('lobby.players')}>
        {living.map(p => (
          <Choice
            key={p.id}
            head={p}
            label={p.name}
            isChosen={sending === null && guess?.target_id === p.id}
            isSending={sending === p.id}
            onChoose={() => choose(p.id)}
          />
        ))}
      </Lines>
    </>
  );
}

/** By day the dead name their suspect, and learn whether they foresaw the last victim. */
export function GhostSuspect() {
  const { room, players, me, nightActions, guessAsGhost } = useGame();
  const { t } = useTranslation();
  if (!room || !me || me.is_alive) return null;

  const mine = nightActions.filter(a => a.actor_id === me.id && a.round === room.round);
  const living = players.filter(p => p.is_alive);
  const suspectId = mine.find(a => a.action_type === 'ghost_suspect')?.target_id;
  const suspect = living.find(p => p.id === suspectId);

  return (
    <>
      {mine.some(a => foresawVictim(a, players)) && <p className="woodcut-ask">{t('ghost.foresaw')}</p>}
      <ChoiceSheet
        label={suspect ? t('ghost.chosen', { name: suspect.name }) : t('ghost.open')}
        title={t('ghost.title')}
        ask={t('ghost.ask')}
        targets={living}
        chosenId={suspectId}
        onChoose={targetId => {
          haptics.selection();
          return guessAsGhost('ghost_suspect', targetId);
        }}
      />
    </>
  );
}
