import { useState } from 'react';
import DayEvent from '@/components/game/DayEvent';
import { MayorBadge } from '@/components/game/Mayor';
import { MarkBadge } from '@/components/game/PlayerNotes';
import TownChat from '@/components/game/TownChat';
import { useGame } from '@/context/GameContext';
import { useTranslation } from '@/context/LanguageContext';
import { usePlayerNotes } from '@/hooks/usePlayerNotes';
import { Player } from '@/types/game';
import { haptics } from '@/utils/haptics';
import { voteWeight } from '@/utils/votes';
import { Choice, Lines } from '@/woodcut/Lines';
import { PageBody } from '@/woodcut/Page';
import Sheet from '@/woodcut/Sheet';

const NOBODY = 'nobody';

/** The village decides who hangs. A line turns red only once the database has accepted the vote. */
export default function VotingPhase() {
  const { room, players, me, isHost, votes, votesCast, submitVote, resolveVoting, loading } = useGame();
  const { t } = useTranslation();
  const { marks } = usePlayerNotes();
  const [isChatOpen, setIsChatOpen] = useState<boolean>(false);
  const [sending, setSending] = useState<string | null>(null);

  if (!room || !me) return null;

  const isAnonymous = Boolean(room.settings?.anonymousVoting);
  const living = players.filter(p => p.is_alive);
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
            <MayorBadge player={target} />
            {id !== me.id && <MarkBadge mark={marks[target.id]} />}
          </span>
        )}
        {!isAnonymous && count > 0 && <span className="woodcut-tag">{t('voting.votesBadge', { count })}</span>}
      </Choice>
    );
  };

  return (
    <PageBody
      actions={(
        <div className="woodcut-pair">
          <button
            type="button"
            className="woodcut-button"
            onClick={() => {
              haptics.tap();
              setIsChatOpen(true);
            }}
          >
            {t('voting.chatBtn')}
          </button>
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
              {t(loading ? 'voting.resolvingBtn' : 'voting.resolveVotingBtn')}
            </button>
          )}
        </div>
      )}
    >
      <h2 className="woodcut-title">{t('voting.title')}</h2>
      <p className="woodcut-ask" role="status">
        {t('voting.voted', { count: votesCast, total: living.length })}
        {isAnonymous && ` ${t('voting.anonymousNotice')}.`}
      </p>
      {room.settings?.mode === 'one_night' && <p className="woodcut-ask">{t('voting.oneNightSubtitle')}</p>}
      <div className="woodcut-recut"><DayEvent /></div>
      <Lines count={living.length + 1} label={t('voting.title')}>
        {living.map(choice)}
        {choice(null)}
      </Lines>
      {isChatOpen && (
        <Sheet title={t('voting.chatBtn')} onClose={() => setIsChatOpen(false)}>
          <div className="woodcut-recut woodcut-chat"><TownChat /></div>
        </Sheet>
      )}
    </PageBody>
  );
}
