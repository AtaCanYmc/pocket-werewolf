import { PACES } from '@/config/pace';
import type { Player, PlayerView, Room, RoleDeckItem, RoomSettings, RoomStatus, NightActionType, NightActionResult, GhostGuessType } from '@/types/game';

interface RoomMembership {
  room: Room;
  player: Player;
}

/** What join_room returns. There is no player for someone who only watches. */
interface JoinResult {
  room: Room;
  player: Player | null;
  session_id: string;
}

/** Sentences about another player, by their key under `events` in the translations. */
export const PHRASES = ['suspects', 'trusts', 'botClaimsSeer', 'seerClears', 'asks'] as const;

export type Phrase = typeof PHRASES[number];

export type PlayerRpc = <T = void>(name: string, params: Record<string, unknown>, options?: { isRepeatable?: boolean; slot?: number }) => Promise<T>;

/** Each seat owns the transport used by its reads, moves and timers. */
export function playerActions(rpc: PlayerRpc, cleanup: () => void) {
  /**
   * Creates a new room and registers the host player.
   * The database generates the room code and enforces the admin password.
   */
  async function createRoom(
    hostName: string,
    hostAvatar: string,
    initialDeck: RoleDeckItem[],
    settings: RoomSettings = {},
    adminPassword?: string,
    isAi: boolean = false
  ): Promise<RoomMembership> {
    // Trigger non-blocking background stale rooms cleanup
    cleanup();

    const result = await rpc<RoomMembership | { error: string }>('create_room', {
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
    // The database returns a wrong admin password instead of failing, so that it can count it
    if (result && typeof result === 'object' && 'error' in result) throw new Error(result.error);
    return result;
  }

  /**
   * Joins an existing room, reconnects a player, or lets someone watch a running game.
   * With `watch`, the caller takes no seat in the lobby either. A `slot` stands for a
   * guest on this phone, here and below.
   */
  async function joinRoom(
    roomCode: string,
    playerName: string,
    playerAvatar: string,
    roomPassword?: string,
    watch: boolean = false,
    slot?: number,
    isAi: boolean = false
  ): Promise<JoinResult> {
    // Trigger non-blocking background stale rooms cleanup
    cleanup();

    const result = await rpc<JoinResult | { error: string }>('join_room', {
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
  const leaveRoom = (roomId: string, slot?: number): Promise<void> =>
    rpc('leave_room', { p_room_id: roomId }, { slot });

  const setReady = (roomId: string, ready: boolean, slot?: number): Promise<void> =>
    rpc('set_ready', { p_room_id: roomId, p_ready: ready }, { slot });

  const addBots = (roomId: string, count: number): Promise<void> =>
    rpc('add_bots', { p_room_id: roomId, p_count: count });

  /**
   * Tells the database this browser is still in the room.
   */
  const sendHeartbeat = (roomId: string, slot?: number): Promise<void> =>
    rpc('heartbeat', { p_room_id: roomId }, { slot });

  /**
   * Takes over as host. The database refuses while the current host is still
   * sending heartbeats, and resolves to whether the caller is the host now.
   */
  const claimHost = (roomId: string, slot?: number): Promise<boolean> =>
    rpc<boolean>('claim_host', { p_room_id: roomId }, { slot });

  /**
   * Deals the deck in the database and opens the role reveal.
   */
  const startGame = (roomId: string): Promise<void> =>
    rpc('start_game', { p_room_id: roomId });

  /**
   * Leaves a phase that has nothing to resolve. Does nothing if the room has
   * already moved on from it.
   */
  const advancePhase = (
    roomId: string,
    from: Extract<RoomStatus, 'role_reveal' | 'dawn' | 'day'>,
    expectedRound?: number
  ): Promise<void> => rpc('advance_phase', {
    p_room_id: roomId,
    p_from: from,
    ...(expectedRound !== undefined && { p_expected_round: expectedRound })
  }, { isRepeatable: true });

  /**
   * Returns a finished game to the lobby.
   */
  const resetToLobby = (roomId: string): Promise<void> =>
    rpc('reset_to_lobby', { p_room_id: roomId });

  /**
   * Reads everything this player may know about the room.
   */
  const getPlayerView = (roomId: string): Promise<PlayerView> =>
    rpc<PlayerView>('get_player_view', { p_room_id: roomId });

  /**
   * Submits or updates a night action; a null target is a pass. Resolves to the
   * result the database computed, which for an inspection is what the player learned.
   */
  const submitNightAction = (
    roomId: string,
    actionType: NightActionType,
    targetId: string | null,
    expectedRound?: number
  ): Promise<NightActionResult> =>
    rpc<NightActionResult>('submit_night_action', {
      p_room_id: roomId,
      p_action_type: actionType,
      p_target_id: targetId,
      ...(expectedRound !== undefined && { p_expected_round: expectedRound })
    }, { isRepeatable: true });

  /** Cupid links two players in the first night; two nulls are a pass. */
  const linkLovers = (roomId: string, firstId: string | null, secondId: string | null): Promise<void> =>
    rpc('link_lovers', { p_room_id: roomId, p_first_id: firstId, p_second_id: secondId }, { isRepeatable: true });

  /**
   * Applies the night's actions and moves on to dawn, the Hunter's shot or the end.
   */
  const resolveNightPhase = (roomId: string, expectedRound?: number): Promise<void> =>
    rpc('resolve_night', {
      p_room_id: roomId,
      ...(expectedRound !== undefined && { p_expected_round: expectedRound })
    }, { isRepeatable: true });

  /**
   * Submits a vote (targetId: string for player, null for Blank/Skip vote, or isRetract to remove vote).
   */
  const submitVote = (
    roomId: string,
    targetId: string | null,
    isRetract: boolean = false,
    expectedRound?: number
  ): Promise<void> =>
    rpc('submit_vote', {
      p_room_id: roomId,
      p_target_id: targetId,
      p_retract: isRetract,
      ...(expectedRound !== undefined && { p_expected_round: expectedRound })
    }, { isRepeatable: true });

  /** Lets the Mayor come forward, so that their vote counts twice. */
  const revealMayor = (roomId: string): Promise<void> =>
    rpc('reveal_mayor', { p_room_id: roomId }, { isRepeatable: true });

  /** The Jailer chooses by day whom to lock up in the coming night; null lets everyone go free. */
  const guessAsGhost = (roomId: string, guess: GhostGuessType, targetId: string | null): Promise<void> =>
    rpc('guess_as_ghost', { p_room_id: roomId, p_guess: guess, p_target_id: targetId }, { isRepeatable: true });

  const jailPlayer = (roomId: string, targetId: string | null): Promise<void> =>
    rpc('jail_player', { p_room_id: roomId, p_target_id: targetId }, { isRepeatable: true });

  /** Passes the word on. Changes nothing if this player has already finished. */
  const endTurn = (roomId: string, speakerId: string): Promise<void> =>
    rpc('end_turn', { p_room_id: roomId, p_speaker_id: speakerId });

  /** One sentence from the player whom the village is about to execute. */
  const sayLastWord = (roomId: string, words: string): Promise<void> =>
    rpc('say_last_word', { p_room_id: roomId, p_words: words });

  /**
   * Counts the votes, applies the execution and moves on.
   */
  const resolveVotingPhase = (roomId: string, expectedRound?: number): Promise<void> =>
    rpc('resolve_voting', {
      p_room_id: roomId,
      ...(expectedRound !== undefined && { p_expected_round: expectedRound })
    }, { isRepeatable: true });

  /**
   * Sends a chat message. The database fills in the sender and picks the ghost
   * channel for dead players.
   */
  const sendChatMessage = (
    roomId: string,
    message: string,
    targetRole: string | null = null
  ): Promise<void> =>
    rpc('send_chat_message', { p_room_id: roomId, p_message: message, p_target_role: targetRole });

  /** Says a sentence that everyone reads in their own language and the bots understand. */
  const sayPhrase = (roomId: string, phrase: Phrase, playerId: string): Promise<void> =>
    rpc('say_phrase', { p_room_id: roomId, p_phrase: phrase, p_player_id: playerId });

  /**
   * Takes the Hunter's final shot; a null target holds fire. The host may only hold fire.
   */
  const resolveHunterShot = (roomId: string, targetId: string | null, expectedRound?: number): Promise<void> =>
    rpc('resolve_hunter_shot', {
      p_room_id: roomId,
      p_target_id: targetId,
      ...(expectedRound !== undefined && { p_expected_round: expectedRound })
    }, {
      // Holding fire twice could take the shot of a second Hunter as well
      isRepeatable: targetId !== null
    });

  /** Ends the current phase if its time is up; the database checks the deadline. */
  const expirePhase = (roomId: string): Promise<void> =>
    rpc('expire_phase', { p_room_id: roomId });

  return {
    createRoom, joinRoom, leaveRoom, setReady, addBots, sendHeartbeat, claimHost, startGame, advancePhase, resetToLobby, getPlayerView,
    submitNightAction, linkLovers, resolveNightPhase,
    submitVote, revealMayor, guessAsGhost, jailPlayer, endTurn, sayLastWord, resolveVotingPhase,
    sendChatMessage, sayPhrase,
    resolveHunterShot,
    expirePhase,
  };
}

export type PlayerActions = ReturnType<typeof playerActions>;
