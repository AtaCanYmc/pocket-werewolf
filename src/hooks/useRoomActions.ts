import { useState } from 'react';
import { sound } from '@/utils/audio';
import { logger } from '@/utils/logger';
import { countRoom } from '@/utils/measure';
import { tvScreen } from '@/utils/tvScreen';
import { phoneSeats } from '@/utils/phoneSeats';
import { roomEdits } from '@/utils/roomEdits';
import { AVATARS, getAdminPassword } from '@/utils/session';
import { errorTexts } from '@/i18n/errorTexts';
import { formatErrorMessage, needsRoomPassword, isNotInRoom } from '@/utils/errors';
import { DEFAULT_PRESETS } from '@/config/roles';
import { PRACTICE_BOTS, PRACTICE_DECK, PRACTICE_SETTINGS } from '@/config/tutorial';
import { addBots, createRoom, getPlayerView, joinRoom, kickPlayer, unblockPlayer, leaveRoom, setReady, setRoomPassword, startGame, updateDeck, updateSettings } from '@/services/roomService';
import { useAutoDeck } from '@/hooks/useAutoDeck';
import { Room, Player, PlayerView, RoleDeckItem, RoomSettings, UserProfile } from '@/types/game';

interface UseRoomActionsProps {
  profile: UserProfile;
  room: Room | null;
  me: Player | null;
  playerCount: number;
  isHost: boolean;
  setSessionId: React.Dispatch<React.SetStateAction<string>>;
  setRoom: React.Dispatch<React.SetStateAction<Room | null>>;
  setPlayers: React.Dispatch<React.SetStateAction<Player[]>>;
  /** `keepEdits` if the host has changed the deck or the rules since the view was asked for. */
  applyView: (view: PlayerView, keepEdits?: boolean) => void;
  clearRoom: () => void;
  setError: (err: string | null) => void;
}

/** One guest joins at a time, or two could get the same slot and share a user. */
let lastGuest: Promise<unknown> = Promise.resolve();

export function useRoomActions({
  profile,
  room,
  me,
  playerCount,
  isHost,
  setSessionId,
  setRoom,
  setPlayers,
  applyView,
  clearRoom,
  setError
}: UseRoomActionsProps) {
  const [loading, setLoading] = useState<boolean>(false);

  /** Shows the room as it is now, without undoing what the host changes while the answer is on its way. */
  const showRoom = async (roomId: string): Promise<void> => {
    const mayLackEdits = roomEdits.watch();
    applyView(await getPlayerView(roomId), mayLackEdits());
  };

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
        // A deck that someone chose stays as it is
        customDeck ? settings : { ...settings, autoDeck: true },
        adminPassword
      );
      countRoom();
      setSessionId(newPlayer.session_id);
      applyView(await getPlayerView(newRoom.id));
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

  /** Opens a room full of bots and deals the roles, for someone who wants to learn the game. */
  const handleStartPractice = async (adminPassword?: string): Promise<void> => {
    setLoading(true);
    setError(null);
    let roomId: string | null = null;
    try {
      const { room: newRoom, player } = await createRoom(
        profile.name, profile.avatar, PRACTICE_DECK, PRACTICE_SETTINGS, adminPassword
      );
      roomId = newRoom.id;
      await addBots(roomId, PRACTICE_BOTS);
      await startGame(roomId);
      const view = await getPlayerView(roomId);
      setSessionId(player.session_id);
      applyView(view);
    } catch (err: unknown) {
      setError(formatErrorMessage(err));
      logger.error('Failed to start a practice game:', err);
      // Nobody will see this room
      if (roomId) leaveRoom(roomId).catch((e: unknown) => logger.debug('Failed to close the practice room:', e));
      throw err;
    } finally {
      setLoading(false);
    }
  };

  /** From a practice game to a room of its own, as the tips and the missing time limits are only for practice. */
  const handleLeavePractice = async (): Promise<void> => {
    const practiceId = room?.id;
    await handleCreateRoom(null, {}, getAdminPassword());
    // Only bots are left in there
    if (practiceId) leaveRoom(practiceId).catch((err: unknown) => logger.debug('Failed to close the practice room:', err));
  };

  const handleJoinRoom = async (code: string, password?: string, asTv = false): Promise<Room> => {
    setLoading(true);
    setError(null);
    try {
      const { room: joinedRoom, player, session_id: joinedSessionId } = await joinRoom(
        code,
        asTv ? 'TV' : profile.name,
        profile.avatar,
        password,
        asTv
      );
      // Someone with a seat keeps it, and their own page
      tvScreen.set({ roomId: asTv && !player ? joinedRoom.id : null });
      setSessionId(joinedSessionId);
      applyView(await getPlayerView(joinedRoom.id));
      return joinedRoom;
    } catch (err: unknown) {
      // The form asks for the password itself
      if (!needsRoomPassword(err)) {
        setError(formatErrorMessage(err));
        logger.error('Failed to join room:', err);
      }
      throw err;
    } finally {
      setLoading(false);
    }
  };

  const joinAsGuest = async (name: string, password?: string): Promise<void> => {
    if (!room || !me) return;
    // A second tab can still be playing with its own guests
    const { room: sharedRoom, guests } = phoneSeats.get();
    if (sharedRoom && sharedRoom.id !== room.id && guests.length > 0) {
      const isOver = await getPlayerView(sharedRoom.id).then(() => false, (err: unknown) => {
        if (isNotInRoom(err)) return true;
        throw err;
      });
      if (!isOver) throw new Error(errorTexts.phoneSharedElsewhere);
    }
    let slot = phoneSeats.freeSlot();
    const avatar = AVATARS[Math.floor(Math.random() * AVATARS.length)];
    const join = () => joinRoom(room.code, name, avatar, password, false, slot);
    // The host removed an earlier guest who had this slot. The next person is someone else.
    const tryNextSlot = (err: unknown): ReturnType<typeof join> => {
      if (!(err instanceof Error) || err.message !== errorTexts.removedFromRoom) throw err;
      slot = phoneSeats.freeSlot(slot + 1);
      return join().catch(tryNextSlot);
    };
    const { player, session_id: guestId } = await join().catch(tryNextSlot);
    if (!player) {
      // The game has started meanwhile, so they would only watch
      await leaveRoom(room.id, slot);
      throw new Error(errorTexts.lobbyOnly);
    }
    phoneSeats.add({ id: room.id, code: room.code, sessionId: me.session_id }, { slot, name, sessionId: guestId, addedAt: Date.now() });
    try {
      await setReady(room.id, true, slot);
      await showRoom(room.id);
    } catch (err: unknown) {
      // They have their seat, and the next poll shows it
      logger.error('Failed to show the new guest:', err);
    }
  };

  const handleAddGuest = (name: string, password?: string): Promise<void> => {
    const guest = lastGuest.then(() => joinAsGuest(name, password));
    lastGuest = guest.catch(() => {});
    return guest;
  };

  const handleRemoveGuest = async (slot: number): Promise<void> => {
    if (!room) return;
    try {
      await leaveRoom(room.id, slot);
      phoneSeats.drop([slot]);
      await showRoom(room.id);
    } catch (err: unknown) {
      logger.error('Failed to remove a guest:', err);
      setError(formatErrorMessage(err));
    }
  };

  const handleLeaveRoom = async (): Promise<void> => {
    if (room) {
      // Someone who is still joining would be left behind
      await lastGuest;
      // Guests first, or one of them could become the host
      const { room: sharedRoom, active, guests } = phoneSeats.get();
      if (active === 0 && sharedRoom?.id === room.id) await Promise.allSettled(guests.map(g => leaveRoom(room.id, g.slot)));
      try {
        await leaveRoom(room.id);
      } catch (err: unknown) {
        logger.error('Error during leave room:', err);
      }
    }
    clearRoom();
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

  const handleAddBots = async (count: number): Promise<void> => {
    if (!isHost || !room) return;

    try {
      await addBots(room.id, count);
      await showRoom(room.id);
    } catch (err: unknown) {
      logger.error('Failed to add bots:', err);
      setError(formatErrorMessage(err));
    }
  };

  // The three host actions below update the screen first. If the database
  // refuses, the error is shown and the next poll restores the real state.
  const handleKickPlayer = async (playerId: string): Promise<void> => {
    if (!isHost || !room) return;

    // During a game a bot takes the seat
    setPlayers(prev => room.status === 'lobby'
      ? prev.filter(p => p.id !== playerId)
      : prev.map(p => p.id === playerId ? { ...p, is_bot: true, is_away: false } : p));
    try {
      const kick = () => kickPlayer(room.id, playerId);
      await (room.status === 'lobby' ? roomEdits.remove(playerId, kick) : kick());
    } catch (err: unknown) {
      logger.error('Failed to kick player:', err);
      setError(formatErrorMessage(err));
    }
  };

  const handleUnblockPlayer = async (blockId: string): Promise<void> => {
    if (!isHost || !room) return;

    try {
      await unblockPlayer(room.id, blockId);
      await showRoom(room.id);
    } catch (err: unknown) {
      logger.error('Failed to unblock player:', err);
      setError(formatErrorMessage(err));
    }
  };

  /** Resolves to whether the password was saved. */
  const handleSetRoomPassword = async (password: string): Promise<boolean> => {
    if (!isHost || !room) return false;

    try {
      await setRoomPassword(room.id, password);
      setRoom(prev => prev ? { ...prev, has_password: password.trim() !== '' } : null);
      return true;
    } catch (err: unknown) {
      logger.error('Failed to set the room password:', err);
      setError(formatErrorMessage(err));
      return false;
    }
  };

  /** A deck chosen by hand no longer follows the number of players. */
  const handleUpdateDeck = async (newDeck: RoleDeckItem[]): Promise<void> => {
    if (room?.settings?.autoDeck) handleUpdateSettings({ autoDeck: false });
    await saveDeck(newDeck);
  };

  const saveDeck = async (newDeck: RoleDeckItem[]): Promise<void> => {
    if (!isHost || !room) return;

    setRoom(prev => prev ? { ...prev, deck: newDeck } : null);
    try {
      await roomEdits.save(() => updateDeck(room.id, newDeck));
    } catch (err: unknown) {
      logger.error('Failed to update deck:', err);
      setError(formatErrorMessage(err));
    }
  };

  const handleUpdateSettings = async (partial: Partial<RoomSettings>): Promise<void> => {
    if (!isHost || !room) return;

    setRoom(prev => prev ? { ...prev, settings: { ...(prev.settings || {}), ...partial } } : null);
    try {
      await roomEdits.save(() => updateSettings(room.id, partial));
    } catch (err: unknown) {
      logger.error('Failed to update room settings:', err);
      setError(formatErrorMessage(err));
    }
  };

  useAutoDeck(room, playerCount, isHost, saveDeck);

  return {
    loading,
    createRoom: handleCreateRoom,
    startPractice: handleStartPractice,
    leavePractice: handleLeavePractice,
    joinRoom: handleJoinRoom,
    leaveRoom: handleLeaveRoom,
    addGuest: handleAddGuest,
    removeGuest: handleRemoveGuest,
    toggleReady: handleToggleReady,
    addBots: handleAddBots,
    kickPlayer: handleKickPlayer,
    unblockPlayer: handleUnblockPlayer,
    setRoomPassword: handleSetRoomPassword,
    updateDeck: handleUpdateDeck,
    updateSettings: handleUpdateSettings
  };
}
