import { useState } from 'react';
import ChatButton from '@/components/game/ChatButton';
import { GhostSuspect } from '@/components/game/GhostGuess';
import Jail from '@/components/game/Jail';
import LastWord from '@/components/game/LastWord';
import { MayorBadge } from '@/components/game/Mayor';
import { MarkBadge } from '@/components/game/PlayerNotes';
import Trial from '@/components/game/Trial';
import VillageEvent from '@/components/game/VillageEvent';
import VotesSoFar from '@/components/game/VotesSoFar';
import { middleCount } from '@/config/houseRules';
import { useGame } from '@/context/GameContext';
import { useTranslation } from '@/context/LanguageContext';
import { usePlayerNotes } from '@/hooks/usePlayerNotes';
import { Player } from '@/types/game';
import { haptics } from '@/utils/haptics';
import { voteWeight } from '@/utils/votes';
import { Choice, Lines } from '@/woodcut/Lines';
import { PageBody } from '@/woodcut/Page';

const NOBODY = 'nobody';

/** The village decides who hangs. A line turns red only once the database has accepted the vote. */
export default function VotingPhase() {
  const { room, players, me, isHost, votes, votesCast, submitVote, resolveVoting, loading } = useGame();
  const { t } = useTranslation();
  const { marks } = usePlayerNotes();
  const [sending, setSending] = useState<string | null>(null);

  if (!room || !me) return null;
  if (room.settings?.condemned) return <LastWord condemnedId={room.settings.condemned} />;

  const court = room.settings?.court;
  if (court?.accused) return <Trial accusedId={court.accused} />;

  const isAnonymous = Boolean(room.settings?.anonymousVoting);
  const living = players.filter(p => p.is_alive);
  // After a tie, everyone votes again between those who were tied
  const runoff = room.settings?.runoff;
  const suspects = living.filter(p => (!runoff || runoff.includes(p.id))
    // Nobody accuses themselves, or whom the village has just acquitted
    && !(court && (p.id === me.id || p.id === court.acquitted)));
  const title = t(court ? 'trial.title' : 'voting.title');
  const roundVotes = votes.filter(v => v.round === (room.round || 1));
  const myVote = roundVotes.find(v => v.voter_id === me.id);
  const allVoted = living.length > 0 && votesCast >= living.length;

  const choose = async (targetId: string | null) => {
    if (sending !== null) return;
    haptics.selection();
    setSending(targetId ?? NOBODY);
    // The line that already has the vote takes it back
    const isRetract = myVote !== undefined && myVote.target_id === targetId;
    await submitVote(isRetract ? null : targetId, isRetract);
    setSending(null);
  };

  const choice = (target: Player | null) => {
    const id = target?.id ?? null;
    const accuser = court && target && players.find(p => roundVotes.some(v => v.voter_id === p.id && v.target_id === id));
    const count = roundVotes.filter(v => v.target_id === id).reduce((sum, v) => sum + voteWeight(v.voter_id, players), 0);
    return (
      <Choice
        key={id ?? NOBODY}
        head={target ?? undefined}
        label={target?.name ?? t('voting.skipVoteTitle')}
        isChosen={sending === null && myVote !== undefined && myVote.target_id === id}
        isSending={sending === (id ?? NOBODY)}
        disabled={!me.is_alive}
        onChoose={() => choose(id)}
      >
        {target && (
          <span className="woodcut-recut contents">
            {id === me.id && <span className="woodcut-tag">{t('lobby.you')}</span>}
            {target.is_ai && <span className="woodcut-tag">{t('lobby.ai')}</span>}
            <MayorBadge player={target} />
            {id !== me.id && <MarkBadge mark={marks[target.id]} />}
          </span>
        )}
        {/* Said out loud, even where the vote is secret */}
        {accuser && <span className="woodcut-tag">{t('trial.accusedBy', { player: accuser.name })}</span>}
        {!court && !isAnonymous && count > 0 && <span className="woodcut-tag">{t('voting.votesBadge', { count })}</span>}
      </Choice>
    );
  };

  return (
    <PageBody
      actions={(
        <div className="woodcut-pair">
          <ChatButton />
          {isHost && (
            <button
              type="button"
              className="woodcut-button"
              data-main
              disabled={!allVoted || loading}
              onClick={() => {
                haptics.impact();
                resolveVoting();
              }}
            >
              {t(loading ? 'voting.resolvingBtn' : court ? 'trial.closeBtn' : 'voting.resolveVotingBtn')}
            </button>
          )}
        </div>
      )}
    >
      <h2 className="woodcut-title">{title}</h2>
      <p className="woodcut-ask" role="status">
        {t('voting.voted', { count: votesCast, total: living.length })}
        {isAnonymous && !court && ` ${t('voting.anonymousNotice')}.`}
      </p>
      {room.settings?.mode === 'one_night' && <p className="woodcut-ask">{t(middleCount(room.settings) > 0 ? 'voting.middleSubtitle' : 'voting.oneNightSubtitle')}</p>}
      <VillageEvent />
      <Jail />
      <GhostSuspect />
      <VotesSoFar />
      <Lines count={suspects.length + 1} label={title}>
        {suspects.map(choice)}
        {choice(null)}
      </Lines>
    </PageBody>
  );
}
