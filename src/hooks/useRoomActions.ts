import { useState } from 'react';
import { sound } from '@/utils/audio';
import { logger } from '@/utils/logger';
import { formatErrorMessage } from '@/utils/errors';
import { DEFAULT_PRESETS } from '@/config/roles';
import { createRoom, joinRoom, kickPlayer, leaveRoom, setReady, updateDeck, updateSettings } from '@/services/roomService';
import { Room, Player, RoleDeckItem, RoomSettings, UserProfile, NightAction, Vote, GameLog } from '@/types/game';

interface UseRoomActionsProps {
  profile: UserProfile;
  room: Room | null;
  me: Player | null;
  isHost: boolean;
  setSessionId: React.Dispatch<React.SetStateAction<string>>;
  setRoom: React.Dispatch<React.SetStateAction<Room | null>>;
  setPlayers: React.Dispatch<React.SetStateAction<Player[]>>;
  setNightActions: React.Dispatch<React.SetStateAction<NightAction[]>>;
  setVotes: React.Dispatch<React.SetStateAction<Vote[]>>;
  setLogs: React.Dispatch<React.SetStateAction<GameLog[]>>;
}

export function useRoomActions({
  profile,
  room,
  me,
  isHost,
  setSessionId,
  setRoom,
  setPlayers,
  setNightActions,
  setVotes,
  setLogs
}: UseRoomActionsProps) {
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  const handleCreateRoom = async (
    customDeck: RoleDeckItem[] | null = null,
    settings: RoomSettings = {},
    adminPassword?: string
  ): Promise<Room> => {
    setLoading(true);
    setError(null);
    try {
      const initialDeck = customDeck || DEFAULT_PRESETS[1].deck;
      const { room: newRoom, player: newPlayer } = await createRoom(
        profile.name,
        profile.avatar,
        initialDeck,
        settings,
        adminPassword
      );
      setSessionId(newPlayer.session_id);
      setRoom(newRoom);
      setPlayers([newPlayer]);
      return newRoom;
    } catch (err: unknown) {
      const formatted = formatErrorMessage(err);
      setError(formatted);
      logger.error('Failed to create room:', err);
      throw err;
    } finally {
      setLoading(false);
    }
  };

  const handleJoinRoom = async (code: string): Promise<Room> => {
    setLoading(true);
    setError(null);
    try {
      const { room: joinedRoom, player: joinedPlayer } = await joinRoom(
        code,
        profile.name,
        profile.avatar
      );
      setSessionId(joinedPlayer.session_id);
      setRoom(joinedRoom);
      return joinedRoom;
    } catch (err: unknown) {
      const formatted = formatErrorMessage(err);
      setError(formatted);
      logger.error('Failed to join room:', err);
      throw err;
    } finally {
      setLoading(false);
    }
  };

  const handleLeaveRoom = async (): Promise<void> => {
    if (room) {
      try {
        await leaveRoom(room.id);
      } catch (err: unknown) {
        logger.error('Error during leave room:', err);
      }
    }
    setRoom(null);
    setPlayers([]);
    setNightActions([]);
    setVotes([]);
    setLogs([]);
  };

  const handleToggleReady = async (): Promise<void> => {
    if (!room || !me) return;

    sound.playClick();
    const newReadyState = !me.is_ready;
    const applyReadyState = (ready: boolean) =>
      setPlayers(prev => prev.map(p => p.id === me.id ? { ...p, is_ready: ready } : p));

    // Optimistic update
    applyReadyState(newReadyState);
    try {
      await setReady(room.id, newReadyState);
    } catch (err: unknown) {
      applyReadyState(!newReadyState);
      logger.error('Failed to toggle ready status:', err);
    }
  };

  // The three host actions below update the screen first. If the database
  // refuses, the error is shown and the next poll restores the real state.
  const handleKickPlayer = async (playerId: string): Promise<void> => {
    if (!isHost || !room) return;

    setPlayers(prev => prev.filter(p => p.id !== playerId));
    try {
      await kickPlayer(room.id, playerId);
    } catch (err: unknown) {
      logger.error('Failed to kick player:', err);
      setError(formatErrorMessage(err));
    }
  };

  const handleUpdateDeck = async (newDeck: RoleDeckItem[]): Promise<void> => {
    if (!isHost || !room) return;

    setRoom(prev => prev ? { ...prev, deck: newDeck } : null);
    try {
      await updateDeck(room.id, newDeck);
    } catch (err: unknown) {
      logger.error('Failed to update deck:', err);
      setError(formatErrorMessage(err));
    }
  };

  const handleUpdateSettings = async (partial: Partial<RoomSettings>): Promise<void> => {
    if (!isHost || !room) return;

    setRoom(prev => prev ? { ...prev, settings: { ...(prev.settings || {}), ...partial } } : null);
    try {
      await updateSettings(room.id, partial);
    } catch (err: unknown) {
      logger.error('Failed to update room settings:', err);
      setError(formatErrorMessage(err));
    }
  };

  return {
    loading,
    error,
    setError,
    createRoom: handleCreateRoom,
    joinRoom: handleJoinRoom,
    leaveRoom: handleLeaveRoom,
    toggleReady: handleToggleReady,
    kickPlayer: handleKickPlayer,
    updateDeck: handleUpdateDeck,
    updateSettings: handleUpdateSettings
  };
}
