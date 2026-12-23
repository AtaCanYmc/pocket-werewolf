import { useState } from 'react';
import { getSupabase } from '@/lib/supabase';
import { sound } from '@/utils/audio';
import { logger } from '@/utils/logger';
import { formatErrorMessage } from '@/utils/errors';
import { DEFAULT_PRESETS } from '@/config/roles';
import { createRoom, joinRoom } from '@/services/roomService';
import { Room, Player, RoleDeckItem, RoomSettings, UserProfile, NightAction, Vote, GameLog } from '@/types/game';

interface UseRoomActionsProps {
  profile: UserProfile;
  room: Room | null;
  players: Player[];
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
  players,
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
    const supabase = getSupabase();
    if (supabase && me && room) {
      try {
        if (isHost && players.length > 1) {
          const nextHost = players.find(p => p.id !== me.id);
          if (nextHost) {
            await supabase.from('players').update({ is_host: true }).eq('id', nextHost.id);
            await supabase.from('rooms').update({ host_session_id: nextHost.session_id }).eq('id', room.id);
          }
          await supabase.from('players').delete().eq('id', me.id);
        } else if (isHost || players.length <= 1) {
          await supabase.from('rooms').delete().eq('id', room.id);
        } else {
          await supabase.from('players').delete().eq('id', me.id);
        }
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
    const supabase = getSupabase();
    if (!supabase || !me) return;

    sound.playClick();
    const newReadyState = !me.is_ready;

    // Optimistic update
    setPlayers(prev => prev.map(p => p.id === me.id ? { ...p, is_ready: newReadyState } : p));

    try {
      const { error: updateError } = await supabase.from('players').update({ is_ready: newReadyState }).eq('id', me.id);
      if (updateError) {
        setPlayers(prev => prev.map(p => p.id === me.id ? { ...p, is_ready: !newReadyState } : p));
        logger.error('Failed to toggle ready status:', updateError);
      }
    } catch (err: unknown) {
      setPlayers(prev => prev.map(p => p.id === me.id ? { ...p, is_ready: !newReadyState } : p));
      logger.error('Failed to toggle ready status:', err);
    }
  };

  const handleKickPlayer = async (playerId: string): Promise<void> => {
    const supabase = getSupabase();
    if (!supabase || !isHost) return;

    setPlayers(prev => prev.filter(p => p.id !== playerId));
    try {
      await supabase.from('players').delete().eq('id', playerId);
    } catch (err: unknown) {
      logger.error('Failed to kick player:', err);
    }
  };

  const handleUpdateDeck = async (newDeck: RoleDeckItem[]): Promise<void> => {
    const supabase = getSupabase();
    if (!supabase || !isHost || !room) return;

    setRoom(prev => prev ? { ...prev, deck: newDeck } : null);
    try {
      await supabase.from('rooms').update({ deck: newDeck }).eq('id', room.id);
    } catch (err: unknown) {
      logger.error('Failed to update deck:', err);
    }
  };

  const handleUpdateSettings = async (partial: Partial<RoomSettings>): Promise<void> => {
    const supabase = getSupabase();
    if (!supabase || !isHost || !room) return;

    const newSettings: RoomSettings = { ...(room.settings || {}), ...partial };
    setRoom(prev => prev ? { ...prev, settings: newSettings } : null);
    try {
      await supabase.from('rooms').update({ settings: newSettings }).eq('id', room.id);
    } catch (err: unknown) {
      logger.error('Failed to update room settings:', err);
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
