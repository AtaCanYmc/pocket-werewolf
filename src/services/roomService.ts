import { getSupabase } from '@/lib/supabase';
import { ROLES } from '@/config/roles';
import { Player, Room, RoleDeckItem, RoomSettings } from '@/types/game';
import { logger } from '@/utils/logger';

interface RoomMembership {
  room: Room;
  player: Player;
}

/**
 * Calls a room membership RPC and surfaces database errors as Error instances.
 */
async function callRoomRpc(
  name: 'create_room' | 'join_room',
  params: Record<string, unknown>
): Promise<RoomMembership> {
  const supabase = getSupabase();
  if (!supabase) throw new Error('Supabase is not configured!');

  const { data, error } = await supabase.rpc(name, params);
  if (error) {
    // PGRST202: the function does not exist, so the project runs an older schema
    if (error.code === 'PGRST202') {
      throw new Error('Your Supabase schema is out of date. Run supabase/schema.sql again in the SQL Editor.');
    }
    throw new Error(error.message);
  }
  return data as RoomMembership;
}

/**
 * Pure function to flatten and shuffle roles from a deck.
 */
export function shuffleDeck(deck: RoleDeckItem[], playerCount: number): string[] {
  const rolePool: string[] = [];
  deck.forEach(item => {
    for (let i = 0; i < item.count; i++) {
      rolePool.push(item.role);
    }
  });

  if (rolePool.length < playerCount) {
    throw new Error(`Deck role count (${rolePool.length}) is less than player count (${playerCount})!`);
  }

  // Fisher-Yates Shuffle
  const shuffled = [...rolePool];
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }

  return shuffled;
}

/**
 * Opportunistically purges stale abandoned lobbies (> 6 hours) and finished matches (> 24 hours).
 * Runs in the background without blocking client execution.
 */
export async function cleanupStaleRooms(): Promise<void> {
  const supabase = getSupabase();
  if (!supabase) return;

  try {
    const sixHoursAgo = new Date(Date.now() - 6 * 60 * 60 * 1000).toISOString();
    const twentyFourHoursAgo = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();

    // 1. Purge stale lobbies created over 6 hours ago
    await supabase
      .from('rooms')
      .delete()
      .eq('status', 'lobby')
      .lt('created_at', sixHoursAgo);

    // 2. Purge stale matches created over 24 hours ago
    await supabase
      .from('rooms')
      .delete()
      .lt('created_at', twentyFourHoursAgo);

    // 3. Purge old game chat logs and events created over 24 hours ago
    await supabase
      .from('game_logs')
      .delete()
      .lt('created_at', twentyFourHoursAgo);
  } catch (err) {
    logger.debug('Opportunistic stale rooms cleanup notice:', err);
  }
}

/**
 * Creates a new room and registers the host player.
 * The database generates the room code and enforces the admin password.
 */
export async function createRoom(
  hostSessionId: string,
  hostName: string,
  hostAvatar: string,
  initialDeck: RoleDeckItem[],
  settings: RoomSettings = {},
  adminPassword?: string
): Promise<RoomMembership> {
  // Trigger non-blocking background stale rooms cleanup
  cleanupStaleRooms().catch(() => {});

  return callRoomRpc('create_room', {
    p_session_id: hostSessionId,
    p_name: hostName,
    p_avatar: hostAvatar,
    p_deck: initialDeck,
    p_settings: {
      revealRoleOnDeath: true,
      nightDuration: 45,
      dayDuration: 90,
      votingDuration: 45,
      allowSelfProtect: true,
      ...settings,
    },
    p_admin_password: adminPassword || null
  });
}

/**
 * Joins an existing room or reconnects a player.
 */
export async function joinRoom(
  roomCode: string,
  sessionId: string,
  playerName: string,
  playerAvatar: string
): Promise<RoomMembership> {
  // Trigger non-blocking background stale rooms cleanup
  cleanupStaleRooms().catch(() => {});

  return callRoomRpc('join_room', {
    p_code: roomCode,
    p_session_id: sessionId,
    p_name: playerName,
    p_avatar: playerAvatar
  });
}

/**
 * Randomly assigns roles using Fisher-Yates shuffle and starts the game.
 */
export async function startGame(
  roomId: string,
  deck: RoleDeckItem[],
  players: Player[]
): Promise<void> {
  const supabase = getSupabase();
  if (!supabase) throw new Error('Supabase is not configured!');

  const rolePool = shuffleDeck(deck, players.length);

  // Assign roles to players
  const updatePromises = players.map((p, idx) => {
    const roleId = (rolePool[idx] || 'Villager') as keyof typeof ROLES;
    const roleDef = ROLES[roleId] || ROLES.Villager;

    return supabase
      .from('players')
      .update({
        role: roleId,
        team: roleDef.team,
        is_alive: true,
        is_revealed: false,
        death_reason: null,
        death_round: null,
        witch_used_save: false,
        witch_used_kill: false,
      })
      .eq('id', p.id);
  });

  await Promise.all(updatePromises);

  // Clear previous actions, votes, and logs
  await supabase.from('night_actions').delete().eq('room_id', roomId);
  await supabase.from('votes').delete().eq('room_id', roomId);
  await supabase.from('game_logs').delete().eq('room_id', roomId);

  // Add initial narrative log
  await supabase.from('game_logs').insert([
    {
      room_id: roomId,
      round: 1,
      message: 'A new game has begun. Roles have been distributed!',
      type: 'info'
    }
  ]);

  // Transition room to role_reveal status
  const { error: roomUpdateError } = await supabase
    .from('rooms')
    .update({
      status: 'role_reveal',
      round: 1,
      winner: null,
      updated_at: new Date().toISOString()
    })
    .eq('id', roomId);

  if (roomUpdateError) {
    logger.error('Failed to transition room to role_reveal:', roomUpdateError);
    throw roomUpdateError;
  }
}

/**
 * Advances to Day discussion.
 */
export async function advanceToDay(roomId: string, round: number): Promise<void> {
  const supabase = getSupabase();
  if (!supabase) return;

  await supabase.from('game_logs').insert([
    {
      room_id: roomId,
      round,
      message: `Day ${round}: Villagers gather in the town square to discuss suspicions!`,
      type: 'info'
    }
  ]);

  const { error } = await supabase
    .from('rooms')
    .update({
      status: 'day',
      updated_at: new Date().toISOString()
    })
    .eq('id', roomId);

  if (error) {
    logger.error('Failed to advance room to day:', error);
    throw error;
  }
}

/**
 * Resets the room and players back to the lobby state.
 */
export async function resetToLobby(roomId: string): Promise<void> {
  const supabase = getSupabase();
  if (!supabase) return;

  await supabase
    .from('players')
    .update({
      role: null,
      team: null,
      is_alive: true,
      is_revealed: false,
      death_reason: null,
      death_round: null,
      is_ready: false,
      witch_used_save: false,
      witch_used_kill: false,
    })
    .eq('room_id', roomId);

  await supabase.from('night_actions').delete().eq('room_id', roomId);
  await supabase.from('votes').delete().eq('room_id', roomId);
  await supabase.from('game_logs').delete().eq('room_id', roomId);

  const { error } = await supabase
    .from('rooms')
    .update({
      status: 'lobby',
      round: 1,
      winner: null,
      updated_at: new Date().toISOString()
    })
    .eq('id', roomId);

  if (error) {
    logger.error('Failed to reset room to lobby:', error);
    throw error;
  }
}
