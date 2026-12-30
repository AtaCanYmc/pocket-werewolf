import { useCallback, useState } from 'react';
import { sound } from '@/utils/audio';
import { logger } from '@/utils/logger';
import { formatErrorMessage } from '@/utils/errors';
import { roomEdits } from '@/utils/roomEdits';
import {
  startGame as engineStartGame,
  advancePhase as engineAdvancePhase,
  submitNightAction as engineSubmitNightAction,
  linkLovers as engineLinkLovers,
  resolveNightPhase as engineResolveNight,
  submitVote as engineSubmitVote,
  revealMayor as engineRevealMayor,
  jailPlayer as engineJailPlayer,
  guessAsGhost as engineGuessAsGhost,
  resolveVotingPhase as engineResolveVoting,
  resolveHunterShot as engineResolveHunterShot,
  sendChatMessage as engineSendChatMessage,
  sayPhrase as engineSayPhrase,
  endTurn as engineEndTurn,
  sayLastWord as engineSayLastWord,
  resetToLobby as engineResetToLobby,
  expirePhase as engineExpirePhase,
  setTimerPaused as engineSetTimerPaused
} from '@/services/gameEngine';
import type { Phrase } from '@/services/chatService';
import { Room, Player, NightAction, Vote, GameLog, NightActionType, GhostGuessType } from '@/types/game';

interface UsePhaseActionsProps {
  room: Room | null;
  me: Player | null;
  isHost: boolean;
  setNightActions: React.Dispatch<React.SetStateAction<NightAction[]>>;
  setVotes: React.Dispatch<React.SetStateAction<Vote[]>>;
  setLogs: React.Dispatch<React.SetStateAction<GameLog[]>>;
  setError: (err: string | null) => void;
}

export function usePhaseActions({
  room,
  me,
  isHost,
  setNightActions,
  setVotes,
  setLogs,
  setError
}: UsePhaseActionsProps) {
  const [phaseLoading, setPhaseLoading] = useState<boolean>(false);

  const handleStartGame = async (): Promise<void> => {
    if (!isHost || !room) return;
    setPhaseLoading(true);
    try {
      // The last change to the deck may still be on its way
      await roomEdits.settled();
      await engineStartGame(room.id);
    } catch (err: unknown) {
      logger.error('Failed to start game:', err);
      setError(formatErrorMessage(err));
    } finally {
      setPhaseLoading(false);
    }
  };

  const handleAdvanceToNight = async (): Promise<void> => {
    if (!isHost || !room) return;
    try {
      await engineAdvancePhase(room.id, 'role_reveal', room.round);
    } catch (err: unknown) {
      logger.error('Failed to advance to night:', err);
      setError(formatErrorMessage(err));
    }
  };

  const handleNightAction = async (
    actionType: NightActionType,
    targetId: string | null
  ): Promise<void> => {
    if (!room || !me) return;
    setError(null); // So the same refusal is shown again

    const isThisAction = (a: NightAction) =>
      a.actor_id === me.id && a.round === room.round && a.action_type === actionType;

    // Instant optimistic update; the database fills in the result
    setNightActions(prev => {
      const filtered = prev.filter(a => !isThisAction(a));
      return [...filtered, {
        id: 'opt_' + Date.now(),
        room_id: room.id,
        round: room.round,
        actor_id: me.id,
        action_type: actionType,
        target_id: targetId,
        result: targetId === null ? { isPass: true } : null
      }];
    });

    try {
      const result = await engineSubmitNightAction(room.id, actionType, targetId, room.round);
      setNightActions(prev => prev.map(a => isThisAction(a) ? { ...a, result } : a));
    } catch (err: unknown) {
      setNightActions(prev => prev.filter(a => !isThisAction(a)));
      logger.error('Failed to submit night action:', err);
      setError(formatErrorMessage(err));
    }
  };

  const handleResolveNight = async (): Promise<void> => {
    if (!room || !isHost) return;
    setPhaseLoading(true);
    try {
      await engineResolveNight(room.id, room.round);
    } catch (err: unknown) {
      logger.error('Failed to resolve night phase:', err);
      setError(formatErrorMessage(err));
    } finally {
      setPhaseLoading(false);
    }
  };

  const handleAdvanceToDay = async (): Promise<void> => {
    if (!isHost || !room) return;
    try {
      await engineAdvancePhase(room.id, 'dawn', room.round);
    } catch (err: unknown) {
      logger.error('Failed to advance to day:', err);
      setError(formatErrorMessage(err));
    }
  };

  const handleAdvanceToVoting = async (): Promise<void> => {
    if (!isHost || !room) return;
    try {
      await engineAdvancePhase(room.id, 'day', room.round);
    } catch (err: unknown) {
      logger.error('Failed to advance to voting:', err);
      setError(formatErrorMessage(err));
    }
  };

  const handleVote = async (targetId: string | null, isRetract: boolean = false): Promise<void> => {
    if (!room || !me) return;
    sound.playClick();
    setError(null); // So the same refusal is shown again

    try {
      await engineSubmitVote(room.id, targetId, isRetract, room.round);
      // Only now: a vote that the database refuses must never look as if it had been cast
      setVotes(prev => {
        const others = prev.filter(v => !(v.voter_id === me.id && v.round === room.round));
        return isRetract ? others : [...others, {
          id: 'sent_' + Date.now(),
          room_id: room.id,
          round: room.round,
          voter_id: me.id,
          target_id: targetId
        }];
      });
    } catch (err: unknown) {
      logger.error('Failed to submit vote:', err);
      setError(formatErrorMessage(err));
    }
  };

  const handleLinkLovers = async (firstId: string | null, secondId: string | null): Promise<void> => {
    if (!room) return;
    setError(null); // So the same refusal is shown again
    try {
      await engineLinkLovers(room.id, firstId, secondId);
    } catch (err: unknown) {
      logger.error('Failed to link the lovers:', err);
      setError(formatErrorMessage(err));
    }
  };

  const handleRevealMayor = async (): Promise<void> => {
    if (!room) return;
    setError(null); // So the same refusal is shown again
    try {
      await engineRevealMayor(room.id);
    } catch (err: unknown) {
      logger.error('Failed to reveal the Mayor:', err);
      setError(formatErrorMessage(err));
    }
  };

  const handleJailPlayer = async (targetId: string | null): Promise<void> => {
    if (!room) return;
    setError(null); // So the same refusal is shown again
    try {
      await engineJailPlayer(room.id, targetId);
    } catch (err: unknown) {
      logger.error('Failed to choose a prisoner:', err);
      setError(formatErrorMessage(err));
    }
  };

  const handleGuessAsGhost = async (guess: GhostGuessType, targetId: string | null): Promise<void> => {
    if (!room) return;
    setError(null);
    try {
      await engineGuessAsGhost(room.id, guess, targetId);
    } catch (err: unknown) {
      logger.error('Failed to guess:', err);
      setError(formatErrorMessage(err));
    }
  };

  const handleResolveVoting = async (): Promise<void> => {
    if (!room || !isHost) return;
    setPhaseLoading(true);
    try {
      await engineResolveVoting(room.id, room.round);
    } catch (err: unknown) {
      logger.error('Failed to resolve voting phase:', err);
      setError(formatErrorMessage(err));
    } finally {
      setPhaseLoading(false);
    }
  };

  const handleHunterShot = async (targetId: string | null): Promise<void> => {
    if (!room || !me) return;
    setPhaseLoading(true);
    try {
      await engineResolveHunterShot(room.id, targetId, room.round);
    } catch (err: unknown) {
      logger.error('Failed to resolve hunter shot:', err);
      setError(formatErrorMessage(err));
    } finally {
      setPhaseLoading(false);
    }
  };

  /** Resolves to whether the message was sent. */
  const handleSendChatMessage = async (message: string, targetRole?: string | null): Promise<boolean> => {
    if (!room || !me) return false;
    sound.playClick();
    setError(null); // So the same refusal is shown again

    const clean = message.trim();
    if (!clean) return false;

    const effectiveTargetRole = targetRole !== undefined ? targetRole : (!me.is_alive ? 'Ghost' : null);

    // Instant optimistic update
    const id = 'opt_msg_' + Date.now();
    setLogs(prev => [
      ...prev,
      {
        id,
        room_id: room.id,
        round: room.round,
        message: clean,
        type: 'chat',
        sender_id: me.id,
        sender_name: me.name,
        sender_avatar: me.avatar,
        target_role: effectiveTargetRole
      }
    ]);

    try {
      await engineSendChatMessage(room.id, clean, targetRole ?? null);
      return true;
    } catch (err: unknown) {
      setLogs(prev => prev.filter(log => log.id !== id));
      logger.error('Failed to send chat message:', err);
      setError(formatErrorMessage(err));
      return false;
    }
  };

  const handleSayPhrase = async (phrase: Phrase, playerId: string): Promise<boolean> => {
    if (!room || !me) return false;
    sound.playClick();
    setError(null); // So the same refusal is shown again
    try {
      await engineSayPhrase(room.id, phrase, playerId);
      return true;
    } catch (err: unknown) {
      logger.error('Failed to say a phrase:', err);
      setError(formatErrorMessage(err));
      return false;
    }
  };

  const handleEndTurn = async (speakerId: string): Promise<void> => {
    if (!room) return;
    setError(null); // So the same refusal is shown again
    try {
      await engineEndTurn(room.id, speakerId);
    } catch (err: unknown) {
      logger.error('Failed to end the turn:', err);
      setError(formatErrorMessage(err));
    }
  };

  const handleSayLastWord = async (words: string): Promise<void> => {
    if (!room) return;
    setError(null); // So the same refusal is shown again
    try {
      await engineSayLastWord(room.id, words);
    } catch (err: unknown) {
      logger.error('Failed to say the last word:', err);
      setError(formatErrorMessage(err));
    }
  };

  /** Resolves to whether the room is a lobby again. */
  const handleResetToLobby = async (): Promise<boolean> => {
    if (!room || !isHost) return false;
    try {
      await engineResetToLobby(room.id);
      return true;
    } catch (err: unknown) {
      logger.error('Failed to reset to lobby:', err);
      setError(formatErrorMessage(err));
      return false;
    }
  };

  // Runs by itself and repeats until the phase has ended, so a failure is only logged
  const roomId = room?.id;
  const handleExpirePhase = useCallback(async (): Promise<void> => {
    if (!roomId) return;
    try {
      await engineExpirePhase(roomId);
    } catch (err: unknown) {
      logger.error('Failed to end the phase:', err);
    }
  }, [roomId]);

  const handleSetTimerPaused = async (paused: boolean): Promise<void> => {
    if (!isHost || !room) return;
    try {
      await engineSetTimerPaused(room.id, paused);
    } catch (err: unknown) {
      logger.error('Failed to pause or resume the timer:', err);
      setError(formatErrorMessage(err));
    }
  };

  return {
    phaseLoading,
    startGame: handleStartGame,
    advanceToNight: handleAdvanceToNight,
    submitNightAction: handleNightAction,
    resolveNight: handleResolveNight,
    advanceToDay: handleAdvanceToDay,
    advanceToVoting: handleAdvanceToVoting,
    submitVote: handleVote,
    linkLovers: handleLinkLovers,
    revealMayor: handleRevealMayor,
    jailPlayer: handleJailPlayer,
    guessAsGhost: handleGuessAsGhost,
    resolveVoting: handleResolveVoting,
    submitHunterShot: handleHunterShot,
    sendChatMessage: handleSendChatMessage,
    sayPhrase: handleSayPhrase,
    endTurn: handleEndTurn,
    sayLastWord: handleSayLastWord,
    resetToLobby: handleResetToLobby,
    expirePhase: handleExpirePhase,
    setTimerPaused: handleSetTimerPaused
  };
}
