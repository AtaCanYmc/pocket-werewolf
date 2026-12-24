import { ROLES } from '@/config/roles';
import { Player, RoleId, WinnerTeam } from '@/types/game';
import { createLocalStore } from '@/utils/localStore';

export interface PlayerStats {
  /** The last games counted, so that a reload does not count one twice */
  gameIds: string[];
  played: number;
  won: number;
  survived: number;
  streak: number;
  bestStreak: number;
  /** How often this player made the best moment of a game */
  moments: number;
  roles: Partial<Record<RoleId, { played: number; won: number }>>;
  /** Badges earned in the last game counted */
  newBadges: BadgeId[];
}

const EMPTY: PlayerStats = {
  gameIds: [], played: 0, won: 0, survived: 0, streak: 0, bestStreak: 0, moments: 0, roles: {}, newBadges: []
};

const winsOf = (stats: PlayerStats, team: 'good' | 'evil') =>
  Object.entries(stats.roles).reduce((sum, [role, { won }]) => sum + (ROLES[role as RoleId]?.team === team ? won : 0), 0);

/** Names and descriptions are under `stats.badges` in the translations. */
export const BADGES = [
  { id: 'firstGame', icon: '🌙', goal: 1, count: (s: PlayerStats) => s.played },
  { id: 'firstWin', icon: '🏆', goal: 1, count: (s: PlayerStats) => s.won },
  { id: 'streak', icon: '🔥', goal: 3, count: (s: PlayerStats) => s.bestStreak },
  { id: 'village', icon: '🏡', goal: 5, count: (s: PlayerStats) => winsOf(s, 'good') },
  { id: 'pack', icon: '🐺', goal: 5, count: (s: PlayerStats) => winsOf(s, 'evil') },
  { id: 'jester', icon: '🃏', goal: 1, count: (s: PlayerStats) => s.roles.Jester?.won ?? 0 },
  { id: 'survivor', icon: '🛡️', goal: 10, count: (s: PlayerStats) => s.survived },
  { id: 'moment', icon: '✨', goal: 1, count: (s: PlayerStats) => s.moments },
  { id: 'roles', icon: '🎭', goal: 6, count: (s: PlayerStats) => Object.keys(s.roles).length },
  { id: 'veteran', icon: '🎖️', goal: 25, count: (s: PlayerStats) => s.played }
] as const;

export type BadgeId = (typeof BADGES)[number]['id'];

export const hasBadge = (stats: PlayerStats, badge: (typeof BADGES)[number]) => badge.count(stats) >= badge.goal;

/** Whether this player is among the winners of a finished game. */
export function isWinner(player: Player, winner: WinnerTeam): boolean {
  if (winner === 'jester') return player.role === 'Jester' && player.death_reason === 'lynched';
  // The Survivor shares the win of whichever side it is
  if (player.role === 'Survivor') return player.is_alive && (winner === 'good' || winner === 'evil');
  return winner !== null && player.role !== null && ROLES[player.role]?.team === winner;
}

interface FinishedGame {
  id: string;
  me: Player;
  winner: WinnerTeam;
  hadBestMoment: boolean;
}

export function addGame(stats: PlayerStats, { id, me, winner, hadBestMoment }: FinishedGame): PlayerStats {
  if (!me.role || stats.gameIds.includes(id)) return stats;
  const won = isWinner(me, winner);
  const role = stats.roles[me.role] ?? { played: 0, won: 0 };
  const streak = won ? stats.streak + 1 : 0;
  const next: PlayerStats = {
    gameIds: [...stats.gameIds, id].slice(-20),
    played: stats.played + 1,
    won: stats.won + Number(won),
    survived: stats.survived + Number(me.is_alive),
    streak,
    bestStreak: Math.max(stats.bestStreak, streak),
    moments: stats.moments + Number(hadBestMoment),
    roles: { ...stats.roles, [me.role]: { played: role.played + 1, won: role.won + Number(won) } },
    newBadges: []
  };
  return { ...next, newBadges: BADGES.filter(b => hasBadge(next, b) && !hasBadge(stats, b)).map(b => b.id) };
}

const store = createLocalStore<PlayerStats>('PW_STATS', EMPTY);

export const playerStats = {
  use: store.use,
  record: (game: FinishedGame) => {
    const next = addGame(store.get(), game);
    if (next !== store.get()) store.set(next);
  },
  // The counted games stay, or an open end screen would count its game again
  clear: () => store.set({ ...EMPTY, gameIds: store.get().gameIds })
};
