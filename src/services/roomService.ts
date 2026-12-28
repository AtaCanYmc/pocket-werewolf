import { browserActions } from './browserActions';
import { callRpc } from '@/lib/supabase';
import type { FinishedGame, RoleDeckItem, RoomSettings } from '@/types/game';

/** What happened in the finished games of a room, oldest first. */
export const getFinishedGames = (roomId: string): Promise<FinishedGame[]> =>
  callRpc<FinishedGame[]>('get_finished_games', { p_room_id: roomId }, { isRepeatable: true });

export const kickPlayer = (roomId: string, playerId: string): Promise<void> =>
  callRpc('kick_player', { p_room_id: roomId, p_player_id: playerId });

/**
 * Lets a player the host removed join again. The ID comes from PlayerView.blocked_players.
 */
export const unblockPlayer = (roomId: string, blockId: string): Promise<void> =>
  callRpc('unblock_player', { p_room_id: roomId, p_block_id: blockId });

export const updateDeck = (roomId: string, deck: RoleDeckItem[]): Promise<void> =>
  callRpc('update_deck', { p_room_id: roomId, p_deck: deck });

export const updateSettings = (roomId: string, changes: Partial<RoomSettings>): Promise<void> =>
  callRpc('update_settings', { p_room_id: roomId, p_changes: changes });

/**
 * Sets the password that new players need; an empty one removes it.
 */
export const setRoomPassword = (roomId: string, password: string): Promise<void> =>
  callRpc('set_room_password', { p_room_id: roomId, p_password: password });

export const { createRoom, joinRoom, leaveRoom, setReady, addBots, sendHeartbeat, claimHost, startGame, advancePhase, resetToLobby, getPlayerView } = browserActions;
