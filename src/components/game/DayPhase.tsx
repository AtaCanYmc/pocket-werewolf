import ChatButton from '@/components/game/ChatButton';
import { GhostSuspect } from '@/components/game/GhostGuess';
import Jail from '@/components/game/Jail';
import { MayorBadge, MayorReveal } from '@/components/game/Mayor';
import { MarkBadge } from '@/components/game/PlayerNotes';
import SpeakingTurn from '@/components/game/SpeakingTurn';
import VillageEvent from '@/components/game/VillageEvent';
import VotesSoFar from '@/components/game/VotesSoFar';
import { middleCount } from '@/config/houseRules';
import { useGame } from '@/context/GameContext';
import { useTranslation } from '@/context/LanguageContext';
import { usePlayerNotes } from '@/hooks/usePlayerNotes';
import { haptics } from '@/utils/haptics';
import Head from '@/woodcut/Head';
import { Choice, Lines } from '@/woodcut/Lines';
import { PageBody } from '@/woodcut/Page';

/** The village talks. The page only helps to remember: marks for the living, a list of the dead. */
export default function DayPhase() {
  const { room, players, me, isHost, advanceToVoting } = useGame();
  const { t } = useTranslation();
  const { marks, cycleMark } = usePlayerNotes();
  if (!room || !me) return null;

  const living = players.filter(p => p.is_alive);
  const dead = players.filter(p => !p.is_alive);

  return (
    <PageBody
      actions={(
        <>
          {!isHost && <p className="woodcut-lead">{t('day.waitingHost')}</p>}
          <div className="woodcut-pair">
            <ChatButton />
            {isHost && (
              <button
                type="button"
                className="woodcut-button"
                data-main
                onClick={() => {
                  haptics.impact();
                  advanceToVoting();
                }}
              >
                {t('day.advanceVotingBtn')}
              </button>
            )}
          </div>
        </>
      )}
    >
      <h2 className="woodcut-title">{t('day.title')}</h2>
      <p className="woodcut-ask">{t(middleCount(room.settings) > 0 ? 'voting.middleSubtitle' : room.settings?.mode === 'one_night' ? 'voting.oneNightSubtitle' : 'day.aliveSubtitle')}</p>
      <SpeakingTurn />
      <VillageEvent />
      <Jail />
      <GhostSuspect />
      <VotesSoFar />
      <div className="woodcut-recut"><MayorReveal /></div>
      <Lines count={living.length} label={t('day.aliveTitle', { count: living.length })}>
        {living.map(p => (
          <Choice
            key={p.id}
            head={p}
            label={p.name}
            disabled={p.id === me.id}
            onChoose={() => {
              haptics.tap();
              cycleMark(p.id);
            }}
          >
            <span className="woodcut-recut contents">
              {p.id === me.id && <span className="woodcut-tag">{t('lobby.you')}</span>}
              {p.is_ai && <span className="woodcut-tag">{t('lobby.ai')}</span>}
              <MayorBadge player={p} />
              {p.id !== me.id && <MarkBadge mark={marks[p.id]} />}
            </span>
          </Choice>
        ))}
      </Lines>
      {dead.length > 0 && (
        <>
          <h3 className="woodcut-subtitle">{t('day.graveyardTitle', { count: dead.length })}</h3>
          <ul className="woodcut-register">
            {dead.map(p => (
              <li key={p.id} className="woodcut-line">
                <Head id={p.id} avatar={p.avatar} isAlive={false} />
                <span className="woodcut-who">{p.name}</span>
                {p.is_ai && <span className="woodcut-tag">{t('lobby.ai')}</span>}
                <span className="woodcut-tag">{p.is_revealed && p.role ? t(`roles.${p.role}.name`) : t('dawn.hiddenRole')}</span>
              </li>
            ))}
          </ul>
        </>
      )}
    </PageBody>
  );
}
