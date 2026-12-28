import { callRpc, callWithoutUser } from '@/lib/supabase';
import { PACES } from '@/config/pace';
import { FinishedGame, Player, PlayerView, Room, RoleDeckItem, RoomSettings, RoomStatus } from '@/types/game';
import { logger } from '@/utils/logger';

interface RoomMembership {
  room: Room;
  player: Player;
}

/**
 * Opportunistically purges stale lobbies (> 6 hours), rooms and logs (> 24 hours).
 * Runs in the background without blocking client execution.
 */
function cleanupStaleRooms(): void {
  callWithoutUser('cleanup_daily_game_logs')
    .catch((err: unknown) => logger.debug('Opportunistic stale rooms cleanup notice:', err));
}

/** What happened in the finished games of a room, oldest first. */
export const getFinishedGames = (roomId: string): Promise<FinishedGame[]> =>
  callRpc<FinishedGame[]>('get_finished_games', { p_room_id: roomId }, { isRepeatable: true });

/** What join_room returns. There is no player for someone who only watches. */
interface JoinResult {
  room: Room;
  player: Player | null;
  session_id: string;
}

/**
 * Creates a new room and registers the host player.
 * The database generates the room code and enforces the admin password.
 */
export async function createRoom(
  hostName: string,
  hostAvatar: string,
  initialDeck: RoleDeckItem[],
  settings: RoomSettings = {},
  adminPassword?: string,
  isAi: boolean = false
): Promise<RoomMembership> {
  // Trigger non-blocking background stale rooms cleanup
  cleanupStaleRooms();

  return callRpc<RoomMembership>('create_room', {
    p_name: hostName,
    p_avatar: hostAvatar,
    p_deck: initialDeck,
    p_settings: {
      revealRoleOnDeath: true,
      ...PACES.normal,
      allowSelfProtect: true,
      ...settings,
    },
    p_admin_password: adminPassword || null,
    ...(isAi && { p_is_ai: true })
  });
}

/**
 * Joins an existing room, reconnects a player, or lets someone watch a running game.
 * With `watch`, the caller takes no seat in the lobby either. A `slot` stands for a
 * guest on this phone, here and below.
 */
export async function joinRoom(
  roomCode: string,
  playerName: string,
  playerAvatar: string,
  roomPassword?: string,
  watch: boolean = false,
  slot?: number,
  isAi: boolean = false
): Promise<JoinResult> {
  // Trigger non-blocking background stale rooms cleanup
  cleanupStaleRooms();

  const result = await callRpc<JoinResult | { error: string }>('join_room', {
    p_code: roomCode,
    p_name: playerName,
    p_avatar: playerAvatar,
    p_room_password: roomPassword || null,
    // Left out otherwise, so that players can join while the database is being updated
    ...(watch && { p_watch: true }),
    ...(isAi && { p_is_ai: true })
  }, {
    // A wrong password would count as two of the few attempts
    isRepeatable: !roomPassword,
    slot
  });
  // The database returns a wrong password instead of failing, so that it can count it
  if ('error' in result) throw new Error(result.error);
  return result;
}

/**
 * Removes the player from the room. The database hands a leaving host's role to
 * another player and deletes an empty room.
 */
export const leaveRoom = (roomId: string, slot?: number): Promise<void> =>
  callRpc('leave_room', { p_room_id: roomId }, { slot });

export const setReady = (roomId: string, ready: boolean, slot?: number): Promise<void> =>
  callRpc('set_ready', { p_room_id: roomId, p_ready: ready }, { slot });

export const kickPlayer = (roomId: string, playerId: string): Promise<void> =>
  callRpc('kick_player', { p_room_id: roomId, p_player_id: playerId });

/**
 * Lets a player the host removed join again. The ID comes from PlayerView.blocked_players.
 */
export const unblockPlayer = (roomId: string, blockId: string): Promise<void> =>
  callRpc('unblock_player', { p_room_id: roomId, p_block_id: blockId });

export const addBots = (roomId: string, count: number): Promise<void> =>
  callRpc('add_bots', { p_room_id: roomId, p_count: count });

export const updateDeck = (roomId: string, deck: RoleDeckItem[]): Promise<void> =>
  callRpc('update_deck', { p_room_id: roomId, p_deck: deck });

export const updateSettings = (roomId: string, changes: Partial<RoomSettings>): Promise<void> =>
  callRpc('update_settings', { p_room_id: roomId, p_changes: changes });

/**
 * Sets the password that new players need; an empty one removes it.
 */
export const setRoomPassword = (roomId: string, password: string): Promise<void> =>
  callRpc('set_room_password', { p_room_id: roomId, p_password: password });

/**
 * Tells the database this browser is still in the room.
 */
export const sendHeartbeat = (roomId: string, slot?: number): Promise<void> =>
  callRpc('heartbeat', { p_room_id: roomId }, { slot });

/**
 * Takes over as host. The database refuses while the current host is still
 * sending heartbeats, and resolves to whether the caller is the host now.
 */
export const claimHost = (roomId: string, slot?: number): Promise<boolean> =>
  callRpc<boolean>('claim_host', { p_room_id: roomId }, { slot });

/**
 * Deals the deck in the database and opens the role reveal.
 */
export const startGame = (roomId: string): Promise<void> =>
  callRpc('start_game', { p_room_id: roomId });

/**
 * Leaves a phase that has nothing to resolve. Does nothing if the room has
 * already moved on from it.
 */
export const advancePhase = (
  roomId: string,
  from: Extract<RoomStatus, 'role_reveal' | 'dawn' | 'day'>
): Promise<void> => callRpc('advance_phase', { p_room_id: roomId, p_from: from }, { isRepeatable: true });

/**
 * Returns a finished game to the lobby.
 */
export const resetToLobby = (roomId: string): Promise<void> =>
  callRpc('reset_to_lobby', { p_room_id: roomId });

/**
 * Reads everything this player may know about the room.
 */
export const getPlayerView = (roomId: string): Promise<PlayerView> =>
  callRpc<PlayerView>('get_player_view', { p_room_id: roomId });
