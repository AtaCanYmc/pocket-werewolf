import { useState } from 'react';
import ChatButton from '@/components/game/ChatButton';
import { GhostSuspect } from '@/components/game/GhostGuess';
import Jail from '@/components/game/Jail';
import VillageEvent from '@/components/game/VillageEvent';
import VotesSoFar from '@/components/game/VotesSoFar';
import { useGame } from '@/context/GameContext';
import { useTranslation } from '@/context/LanguageContext';
import { haptics } from '@/utils/haptics';
import { votersOf, voteWeight } from '@/utils/votes';
import Head from '@/woodcut/Head';
import { Choice, Lines } from '@/woodcut/Lines';
import { PageBody } from '@/woodcut/Page';

type Verdict = 'guilty' | 'innocent';

/** Two players accused someone, who speaks first. Then everyone else finds them guilty or innocent. */
export default function Trial({ accusedId }: { accusedId: string }) {
  const { room, players, me, isHost, votes, votesCast, submitVote, resolveVoting, loading } = useGame();
  const { t } = useTranslation();
  const [sending, setSending] = useState<Verdict | null>(null);

  const accused = players.find(p => p.id === accusedId);
  if (!room || !me || !accused) return null;

  const isVerdict = room.settings?.court?.stage === 'verdict';
  const isMe = accusedId === me.id;
  const voters = votersOf(room, players);
  const roundVotes = votes.filter(v => v.round === room.round);
  // A vote for the accused is one for guilty, and a vote for nobody one for innocent
  const verdictOf = (targetId: string | null): Verdict => targetId === null ? 'innocent' : 'guilty';
  const myVote = roundVotes.find(v => v.voter_id === me.id);

  const choose = async (verdict: Verdict) => {
    if (sending !== null) return;
    haptics.selection();
    setSending(verdict);
    const targetId = verdict === 'guilty' ? accusedId : null;
    // The line that already has the vote takes it back
    const isRetract = myVote !== undefined && myVote.target_id === targetId;
    await submitVote(isRetract ? null : targetId, isRetract);
    setSending(null);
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
              disabled={loading || (isVerdict && votesCast < voters.length)}
              onClick={() => {
                haptics.impact();
                resolveVoting();
              }}
            >
              {t(loading ? 'voting.resolvingBtn' : isVerdict ? 'voting.resolveVotingBtn' : 'trial.toVerdict')}
            </button>
          )}
        </div>
      )}
    >
      <h2 className="woodcut-title">{accused.name}</h2>
      <VillageEvent />
      <div className="woodcut-condemned"><Head id={accused.id} avatar={accused.avatar} isAlive /></div>
      {isVerdict && (
        <>
          <p className="woodcut-ask" role="status">
            {t('voting.voted', { count: votesCast, total: voters.length })}
            {room.settings?.anonymousVoting && ` ${t('voting.anonymousNotice')}.`}
          </p>
          {!isMe && (
            <Lines count={2} label={t('trial.verdict', { player: accused.name })}>
              {(['guilty', 'innocent'] as const).map(verdict => {
                const count = roundVotes.filter(v => verdictOf(v.target_id) === verdict)
                  .reduce((sum, v) => sum + voteWeight(v.voter_id, players), 0);
                return (
                  <Choice
                    key={verdict}
                    label={t(`trial.${verdict}`)}
                    isChosen={sending === null && myVote !== undefined && verdictOf(myVote.target_id) === verdict}
                    isSending={sending === verdict}
                    disabled={!me.is_alive}
                    onChoose={() => choose(verdict)}
                  >
                    {!room.settings?.anonymousVoting && count > 0 && <span className="woodcut-tag">{t('voting.votesBadge', { count })}</span>}
                  </Choice>
                );
              })}
            </Lines>
          )}
        </>
      )}
      <Jail />
      <GhostSuspect />
      <VotesSoFar />
    </PageBody>
  );
}
