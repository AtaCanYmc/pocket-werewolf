/**
 * Pocket Werewolf - TypeScript Core Game Type Definitions
 */

export type RoleId =
  | 'Werewolf'
  | 'Villager'
  | 'Seer'
  | 'Doctor'
  | 'Witch'
  | 'Hunter'
  | 'Sorceress'
  | 'BlindMinion'
  | 'KnowingMinion'
  | 'DreamWolf'
  | 'ShadowWolf'
  | 'AlphaWolf'
  | 'WhiteWolf'
  | 'Medium'
  | 'Jester'
  | 'Survivor'
  | 'Bodyguard'
  | 'Mayor'
  | 'Cupid'
  | 'SerialKiller'
  | 'Jailer';

export type Team = 'good' | 'evil' | 'neutral';

export interface RoleDefinition {
  id: RoleId;
  name: string;
  team: Team;
  color: string;
  glowColor: string;
  description: string;
  nightOrder: number | null;
  hasNightAction: boolean;
  actionPrompt: string | null;
  actionType: string | null;
  targetScope?: string;
}

export interface RoleDeckItem {
  role: RoleId;
  count: number;
}

export interface RolePreset {
  /** Also the key of its name under `lobby.presets` in the translations */
  id: string;
  minPlayers: number;
  deck: RoleDeckItem[];
}

export type RoomStatus =
  | 'lobby'
  | 'role_reveal'
  | 'night'
  | 'hunter_shot'
  | 'dawn'
  | 'day'
  | 'voting'
  | 'ended';

export type WinnerTeam = 'good' | 'evil' | 'jester' | 'serial_killer' | 'white_wolf' | 'draw' | null;

export interface PendingHunter {
  hunterId: string;
  returnTo: 'dawn' | 'night';
  nextRound: number;
}

/** How far a trial is: accusing until two players name the same person, who then speaks, and the others judge. */
export interface Court {
  stage: 'accusing' | 'defence' | 'verdict';
  /** Who stands trial, by ID */
  accused?: string;
  /** Who was acquitted today, by ID. The trial after that is the last of the day. */
  acquitted?: string;
}

export type GameMode = 'classic' | 'one_night';

export interface RoomSettings {
  /** Classic if absent */
  mode?: GameMode;
  revealRoleOnDeath?: boolean;
  nightDuration?: number;
  dayDuration?: number;
  votingDuration?: number;
  allowSelfProtect?: boolean;
  anonymousVoting?: boolean;
  /** A new rule changes the vote every day */
  villageEvents?: boolean;
  /** Today's rule: a key under `events` */
  dayEvent?: string;
  /** From the second night on, a new rule changes how each night ends */
  nightEvents?: boolean;
  /** Tonight's rule, or last night's by day: a key under `events` */
  nightEvent?: string;
  /** Neither the wolves nor a Serial Killer can kill in the first night. Not in One Night. */
  calmFirstNight?: boolean;
  /** A tie leads to a second vote, between those who were tied */
  runoffVote?: boolean;
  /** Whom the village condemns may say one sentence before the execution */
  lastWord?: boolean;
  /** One Night only: three more roles than players, which nobody gets */
  middleCards?: boolean;
  /** Two players accuse someone, who speaks, and the others judge. Not in One Night. */
  trial?: boolean;
  /** The trial that is going on. The status of the room stays `voting`. */
  court?: Court;
  /** By day the living speak one by one before everybody may talk */
  speakingTurns?: boolean;
  /** Who has yet to speak today, by ID. The first one has the word. */
  speakers?: string[];
  /** Who may say the last word now, by ID */
  condemned?: string;
  /** Who is in the second vote that is going on, by ID */
  runoff?: string[];
  /** Normal if absent */
  botLevel?: 'easy' | 'normal' | 'hard';
  /** AI players may join in the lobby. Off by default. */
  allowAi?: boolean;
  /** The deck adjusts itself to the number of players, until the host changes it by hand */
  autoDeck?: boolean;
  /** A practice game that explains itself */
  tutorial?: boolean;
  pendingHunter?: PendingHunter | null;
}

export interface Room {
  id: string;
  code: string;
  host_session_id: string;
  status: RoomStatus;
  round: number;
  phase_timer_seconds?: number;
  phase_end_time?: string | null;
  is_timer_paused?: boolean;
  timer_remaining_ms?: number;
  deck: RoleDeckItem[];
  settings: RoomSettings;
  winner: WinnerTeam;
  /** New players need a password to join */
  has_password?: boolean;
  created_at?: string;
  updated_at?: string;
}

export type DeathReason =
  | 'night_kill'
  | 'lynched'
  | 'witch_poison'
  | 'hunter_shot'
  | 'heartbreak'
  | 'serial_kill'
  | null;

export interface Player {
  id: string;
  room_id: string;
  session_id: string;
  name: string;
  avatar: string;
  is_host: boolean;
  is_ready: boolean;
  is_alive: boolean;
  /** Everyone knows the role: after death if the room shows roles, or a Mayor who came forward */
  is_revealed: boolean;
  role: RoleId | null;
  team: Team | null;
  death_reason: DeathReason;
  death_round: number | null;
  witch_used_save?: boolean;
  witch_used_kill?: boolean;
  /** Whom Cupid linked them to. Others see it only after the game. */
  lover_id?: string | null;
  /** The role before an Alpha Wolf turned them. Others see it only after the game. */
  turned_from?: RoleId | null;
  /** Locked up in the current night, or in the last one by day. Others see it only after the game. */
  in_jail?: boolean | null;
  joined_at?: string;
  /** Played by the database */
  is_bot?: boolean;
  /** Played by an external AI */
  is_ai?: boolean;
  /** Their browser has not reported in for a while */
  is_away?: boolean;
  /** Finished games in this room, and how many of them they won. Missing before the first, and for bots. */
  games?: number;
  wins?: number;
}

export type NightActionType =
  | 'werewolf_kill'
  | 'seer_inspect'
  | 'doctor_heal'
  | 'witch_heal'
  | 'witch_kill'
  | 'sorceress_inspect'
  | 'bodyguard_guard'
  | 'cupid_link'
  | 'serial_kill'
  | 'alpha_turn'
  | 'jail'
  | 'white_kill';

/** What the dead guess: the wolves' victim at night, and a suspect by day */
export type GhostGuessType = 'ghost_victim' | 'ghost_suspect';

export type NightActionResult = {
  /** The victim of an Alpha Wolf joined the pack */
  turned?: boolean;
  /** The prisoner of a Jailer spent the following night in jail */
  jailed?: boolean;
  isPass?: boolean;
  targetId?: string;
  targetName?: string;
  isEvil?: boolean;
  isSeer?: boolean;
} | null;

export interface NightAction {
  id: string;
  room_id: string;
  round: number;
  actor_id: string;
  action_type: NightActionType | GhostGuessType;
  target_id: string | null;
  result?: NightActionResult;
  created_at?: string;
}

export interface Vote {
  id: string;
  room_id: string;
  round: number;
  voter_id: string;
  target_id: string | null;
  created_at?: string;
}

export type GameLogType =
  | 'info'
  | 'night_result'
  | 'lynch'
  | 'warning'
  | 'chat';

export interface GameLog {
  id: string;
  room_id: string;
  round: number;
  message: string;
  type: GameLogType;
  sender_id?: string | null;
  sender_name?: string | null;
  sender_avatar?: string | null;
  target_role?: string | null;
  /** What happened, or what a bot said or someone chose to say, to show in the player's language. Null for what people write themselves. */
  event?: GameEvent | null;
  created_at?: string;
}

/** Written by the game functions in the database. `key` is a key under `events` in the translations. */
export interface GameEvent {
  key: string;
  player?: string;
  /** The names of those who are in a second vote */
  players?: string;
  /** What the condemned said */
  words?: string;
  /** Two players can share a name. Only for the shot of a Hunter and a broken heart. */
  playerId?: string;
  /** Null when the room hides roles on death */
  role?: RoleId | null;
  votes?: number;
  count?: number;
  /** The player a bot speaks against, by ID */
  accused?: string;
}

/**
 * What get_player_view() returns: everything this player may know about the room.
 * Roles they may not know are null, and night_actions holds only their own.
 */
export interface BlockedPlayer {
  id: string;
  name: string;
}

export interface Spectator {
  id: string;
  name: string;
}

export interface PlayerView {
  room: Room;
  /** The database's clock, to count down to room.phase_end_time */
  server_time: string;
  players: Player[];
  night_actions: NightAction[];
  /** Only the player's own vote when the room votes anonymously */
  votes: Vote[];
  votes_cast: number;
  logs: GameLog[];
  /** The roles that nobody got, once the game is over */
  middle_cards: RoleId[] | null;
  can_hunt: boolean;
  /** For a Witch who can still save: whom the pack is attacking tonight */
  pack_target_id: string | null;
  /** For the host during the night */
  night_progress: { required: number; completed: number } | null;
  /** For the host: who was removed from the lobby and cannot come back */
  blocked_players: BlockedPlayer[];
  /** Whether this user only watches, and has no row in players */
  spectating: boolean;
  spectators: Spectator[];
}

/** What get_finished_games() returns for each game that a room has finished. */
export interface FinishedGame {
  winner: WinnerTeam;
  players: Pick<Player, 'id' | 'session_id' | 'name' | 'is_bot' | 'role' | 'team' | 'is_alive' | 'death_reason' | 'death_round' | 'turned_from'>[];
  night_actions: Pick<NightAction, 'round' | 'actor_id' | 'action_type' | 'target_id' | 'result'>[];
  /** Empty if the room voted in secret */
  votes: Pick<Vote, 'round' | 'voter_id' | 'target_id'>[];
  /** Only the nights in which nobody could die */
  logs: Pick<GameLog, 'round' | 'event'>[];
}

export interface UserProfile {
  name: string;
  avatar: string;
}

export interface SupabaseCredentials {
  url: string;
  key: string;
  isConfigured: boolean;
}

export type LanguageCode = 'en' | 'tr' | 'fr' | 'de';

export interface LanguageMeta {
  code: LanguageCode;
  name: string;
}
