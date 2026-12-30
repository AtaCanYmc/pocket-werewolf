import React, { createContext, useContext, useState, useMemo, useCallback, useEffect, ReactNode } from 'react';
import { getSupabaseCredentials } from '@/lib/supabase';
import { getStoredProfile, saveActiveRoom, saveStoredProfile } from '@/utils/session';
import { giveUpSeat, phoneSeats } from '@/utils/phoneSeats';
import { sound } from '@/utils/audio';
import { translateError } from '@/utils/errors';
import { notePhase } from '@/utils/errorReports';
import { followGame } from '@/utils/measure';
import { roomEdits } from '@/utils/roomEdits';
import { useTranslation } from '@/context/LanguageContext';
import type { Phrase } from '@/services/chatService';
import { ROLES } from '@/config/roles';
import { ConnectionProblem, useRealtimeRoom } from '@/hooks/useRealtimeRoom';
import { useResumeRoom } from '@/hooks/useResumeRoom';
import { useRoomActions } from '@/hooks/useRoomActions';
import { usePhaseActions } from '@/hooks/usePhaseActions';
import {
  Room,
  Player,
  PlayerView,
  NightAction,
  Vote,
  BlockedPlayer, Spectator, GameLog,
  UserProfile,
  SupabaseCredentials,
  RoleDefinition,
  RoleDeckItem,
  GhostGuessType,
  NightActionType,
  RoomSettings, RoleId
} from '@/types/game';

interface GameContextValue {
  credentials: SupabaseCredentials;
  profile: UserProfile;
  updateProfile: (name: string, avatar: string) => void;
  sessionId: string;
  room: Room | null;
  players: Player[];
  me: Player | null;
  isHost: boolean;
  myRole: RoleDefinition | null;
  nightActions: NightAction[];
  votes: Vote[];
  /** What the database worked out for this player; see PlayerView */
  votesCast: number;
  canHunt: boolean;
  packTargetId: string | null;
  nightProgress: PlayerView['night_progress'];
  blockedPlayers: BlockedPlayer[];
  isSpectator: boolean;
  spectators: Spectator[];
  /** The roles that nobody got, once a game with cards in the middle is over */
  middleCards: RoleId[];
  /** Milliseconds to add to this device's clock to get the database's */
  clockOffset: number;
  logs: GameLog[];
  loading: boolean;
  error: string | null;
  /** Why the last requests failed, so the screen may be out of date */
  connectionProblem: ConnectionProblem | null;
  /** Returning to the room from before a reload */
  resuming: boolean;
  cancelResume: () => void;
  soundEnabled: boolean;
  toggleSound: () => void;
  createRoom: (customDeck?: RoleDeckItem[] | null, settings?: RoomSettings, adminPassword?: string) => Promise<Room>;
  startPractice: (adminPassword?: string) => Promise<void>;
  /** Opens a normal room in place of the practice game. Rejects if there is none to be had. */
  leavePractice: () => Promise<void>;
  joinRoom: (code: string, password?: string, asTv?: boolean) => Promise<Room>;
  leaveRoom: () => Promise<void>;
  /** Adds someone without a phone, who plays on this one. Rejects if they cannot join. */
  addGuest: (name: string, password?: string) => Promise<void>;
  removeGuest: (slot: number) => Promise<void>;
  toggleReady: () => Promise<void>;
  addBots: (count: number) => Promise<void>;
  kickPlayer: (playerId: string) => Promise<void>;
  unblockPlayer: (blockId: string) => Promise<void>;
  /** An empty password removes it. Resolves to whether it was saved. */
  setRoomPassword: (password: string) => Promise<boolean>;
  updateDeck: (newDeck: RoleDeckItem[]) => Promise<void>;
  updateSettings: (partial: Partial<RoomSettings>) => Promise<void>;
  startGame: () => Promise<void>;
  advanceToNight: () => Promise<void>;
  submitNightAction: (actionType: NightActionType, targetId: string | null) => Promise<void>;
  resolveNight: () => Promise<void>;
  advanceToDay: () => Promise<void>;
  advanceToVoting: () => Promise<void>;
  submitVote: (targetId: string | null, isRetract?: boolean) => Promise<void>;
  /** Cupid's choice; two nulls are a pass */
  linkLovers: (firstId: string | null, secondId: string | null) => Promise<void>;
  revealMayor: () => Promise<void>;
  jailPlayer: (targetId: string | null) => Promise<void>;
  guessAsGhost: (guess: GhostGuessType, targetId: string | null) => Promise<void>;
  resolveVoting: () => Promise<void>;
  submitHunterShot: (targetId: string | null) => Promise<void>;
  sendChatMessage: (message: string, targetRole?: string | null) => Promise<boolean>;
  /** Resolves to whether it was said. */
  sayPhrase: (phrase: Phrase, playerId: string) => Promise<boolean>;
  endTurn: (speakerId: string) => Promise<void>;
  sayLastWord: (words: string) => Promise<void>;
  /** Resolves to whether the room is a lobby again. */
  resetToLobby: () => Promise<boolean>;
  expirePhase: () => Promise<void>;
  setTimerPaused: (paused: boolean) => Promise<void>;
  refreshRoomData: (roomId: string) => Promise<void>;
}

const GameContext = createContext<GameContextValue | null>(null);

const NO_FACTS = {
  votesCast: 0,
  canHunt: false,
  packTargetId: null as string | null,
  nightProgress: null as PlayerView['night_progress'],
  blockedPlayers: [] as BlockedPlayer[],
  isSpectator: false,
  spectators: [] as Spectator[],
  middleCards: [] as RoleId[]
};

/** Starts afresh when the phone goes to someone else, so that nothing of the last person stays. */
export function GameProvider({ children }: { children: ReactNode }) {
  const { active } = phoneSeats.use();
  return <SeatProvider key={active} slot={active}>{children}</SeatProvider>;
}

function SeatProvider({ slot, children }: { slot: number; children: ReactNode }) {
  const [credentials] = useState<SupabaseCredentials>(getSupabaseCredentials());
  const [profile, setProfile] = useState<UserProfile>(getStoredProfile());
  // Supabase user ID, known once the player has created or joined a room
  const [sessionId, setSessionId] = useState<string>('');

  // Game States
  const [room, setRoom] = useState<Room | null>(null);
  const [players, setPlayers] = useState<Player[]>([]);
  const [nightActions, setNightActions] = useState<NightAction[]>([]);
  const [votes, setVotes] = useState<Vote[]>([]);
  const [logs, setLogs] = useState<GameLog[]>([]);
  const [facts, setFacts] = useState(NO_FACTS);
  const [connectionProblem, setConnectionProblem] = useState<ConnectionProblem | null>(null);
  const [clockOffset, setClockOffset] = useState<number>(0);
  const [error, setError] = useState<string | null>(null);
  const { t } = useTranslation();
  const [soundEnabled, setSoundEnabled] = useState<boolean>(sound.enabled);

  // Profile Update
  const updateProfile = (name: string, avatar: string) => {
    saveStoredProfile(name, avatar);
    setProfile({ name, avatar });
  };

  // Toggle Sound FX
  const toggleSound = () => {
    const isNowOn = sound.toggleSound();
    setSoundEnabled(isNowOn);
  };

  // Current Player
  const me = useMemo(() => {
    return players.find(p => p.session_id === sessionId) || null;
  }, [players, sessionId]);

  const isHost = Boolean(me?.is_host);

  // Current Player's Role
  const myRole = useMemo(() => {
    if (!me || !me.role) return null;
    return ROLES[me.role] || null;
  }, [me]);

  const applyView = useCallback((view: PlayerView, keepEdits = false) => {
    // Each answer is late by its own travel time; follow only a real difference,
    // so the countdown does not jump back and forth
    const offset = Date.parse(view.server_time) - Date.now();
    setClockOffset(current => Math.abs(offset - current) > 1000 ? offset : current);
    notePhase(view.room.status);
    setRoom(prev => keepEdits && prev?.id === view.room.id && view.room.status === 'lobby'
      ? { ...view.room, deck: prev.deck, settings: prev.settings } : view.room);
    setPlayers(keepEdits && view.room.status === 'lobby' ? roomEdits.withoutRemoved(view.players) : view.players);
    setNightActions(view.night_actions);
    setVotes(view.votes);
    setLogs(view.logs);
    setFacts({
      votesCast: view.votes_cast,
      canHunt: view.can_hunt,
      packTargetId: view.pack_target_id,
      nightProgress: view.night_progress,
      // Missing until the database has the function's new version
      blockedPlayers: view.blocked_players ?? [],
      isSpectator: view.spectating ?? false,
      spectators: view.spectators ?? [],
      middleCards: view.middle_cards ?? []
    });
  }, []);

  const clearRoom = useCallback((wasRemoved = false) => {
    notePhase(undefined);
    setRoom(null);
    setPlayers([]);
    setNightActions([]);
    setVotes([]);
    setLogs([]);
    setFacts(NO_FACTS);
    giveUpSeat(wasRemoved);
  }, []);

  // Return to the same room after a reload. The status is a dependency so that a
  // game in progress stays recent.
  const roomId = room?.id;
  const roomCode = room?.code;
  const roomStatus = room?.status;
  useEffect(() => {
    if (slot === 0 && roomId && roomCode && sessionId) saveActiveRoom({ id: roomId, code: roomCode, sessionId });
  }, [slot, roomId, roomCode, roomStatus, sessionId]);

  useEffect(() => {
    if (room && isHost) followGame(room, players);
  }, [room, players, isHost]);

  // A guest whom the host removed, or whose seat a bot took. Someone who just came may be
  // missing in an answer that was on its way.
  useEffect(() => {
    const { room: sharedRoom, active, guests } = phoneSeats.get();
    // A second tab can show another room
    if (sharedRoom?.id !== roomId) return;
    const gone = guests.filter(g => g.slot !== active && Date.now() - g.addedAt > 15_000
      && !players.some(p => p.session_id === g.sessionId));
    if (players.length > 0 && gone.length > 0) phoneSeats.drop(gone.map(g => g.slot));
  }, [players, roomId]);

  const handleResume = useCallback((view: PlayerView, savedSessionId: string) => {
    setSessionId(savedSessionId);
    applyView(view);
  }, [applyView]);
  const { resuming, cancelResume } = useResumeRoom(handleResume);

  // Hook 1: Realtime Synchronization & Polling
  const { refreshRoomData } = useRealtimeRoom({
    room,
    players,
    isSpectator: facts.isSpectator,
    sessionId,
    applyView,
    clearRoom,
    setError,
    setConnectionProblem
  });

  // Hook 2: Room Lifecycle Actions
  const {
    loading: roomLoading,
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
  } = useRoomActions({
    profile,
    room,
    me,
    playerCount: players.length,
    isHost,
    setSessionId,
    setRoom,
    setPlayers,
    applyView,
    clearRoom,
    setError
  });

  // Hook 3: Phase Progression & In-game Actions
  const {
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
  } = usePhaseActions({
    room,
    me,
    isHost,
    setNightActions,
    setVotes,
    setLogs,
    setError
  });

  const value: GameContextValue = {
    credentials,
    profile,
    updateProfile,
    sessionId,
    room,
    players,
    me,
    isHost,
    myRole,
    nightActions,
    votes,
    ...facts,
    clockOffset,
    logs,
    loading: roomLoading || phaseLoading,
    connectionProblem,
    resuming,
    cancelResume,
    error: error && translateError(error, t),
    soundEnabled,
    toggleSound,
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
    updateSettings: handleUpdateSettings,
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
    setTimerPaused: handleSetTimerPaused,
    refreshRoomData
  };

  return <GameContext.Provider value={value}>{children}</GameContext.Provider>;
}

export function useGame(): GameContextValue {
  const context = useContext(GameContext);
  if (!context) {
    throw new Error('useGame must be used within a GameProvider');
  }
  return context;
}
