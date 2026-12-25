import { ROLES } from '@/config/roles';
import { Player, RoleId, WinnerTeam } from '@/types/game';
import { createLocalStore } from '@/utils/localStore';
import { isWinner } from '@/utils/isWinner';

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
  { id: 'firstGame', goal: 1, count: (s: PlayerStats) => s.played },
  { id: 'firstWin', goal: 1, count: (s: PlayerStats) => s.won },
  { id: 'streak', goal: 3, count: (s: PlayerStats) => s.bestStreak },
  { id: 'village', goal: 5, count: (s: PlayerStats) => winsOf(s, 'good') },
  { id: 'pack', goal: 5, count: (s: PlayerStats) => winsOf(s, 'evil') },
  { id: 'jester', goal: 1, count: (s: PlayerStats) => s.roles.Jester?.won ?? 0 },
  { id: 'survivor', goal: 10, count: (s: PlayerStats) => s.survived },
  { id: 'moment', goal: 1, count: (s: PlayerStats) => s.moments },
  { id: 'roles', goal: 6, count: (s: PlayerStats) => Object.keys(s.roles).length },
  { id: 'veteran', goal: 25, count: (s: PlayerStats) => s.played }
] as const;

export type BadgeId = (typeof BADGES)[number]['id'];

export const hasBadge = (stats: PlayerStats, badge: (typeof BADGES)[number]) => badge.count(stats) >= badge.goal;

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

const count = (value: unknown) => (typeof value === 'number' && Number.isInteger(value) && value > 0 ? value : 0);

/** A record that came from outside this device. Leaves out whatever this version cannot count. */
export function readStats(value: unknown): PlayerStats | null {
  if (typeof value !== 'object' || value === null) return null;
  const raw = value as Record<string, unknown>;
  const roles: PlayerStats['roles'] = {};
  for (const [role, entry] of Object.entries(raw.roles ?? {})) {
    if (!Object.hasOwn(ROLES, role)) continue;
    roles[role as RoleId] = { played: count(entry?.played), won: count(entry?.won) };
  }
  return {
    gameIds: Array.isArray(raw.gameIds) ? raw.gameIds.filter(id => typeof id === 'string').slice(-20) : [],
    played: count(raw.played),
    won: count(raw.won),
    survived: count(raw.survived),
    streak: count(raw.streak),
    bestStreak: count(raw.bestStreak),
    moments: count(raw.moments),
    roles,
    newBadges: []
  };
}

const store = createLocalStore<PlayerStats>('PW_STATS', EMPTY);

export const playerStats = {
  use: store.use,
  get: store.get,
  record: (game: FinishedGame) => {
    const next = addGame(store.get(), game);
    if (next !== store.get()) store.set(next);
  },
  // The games counted here stay too, for the same reason as below
  replace: (next: PlayerStats) => store.set({ ...next, gameIds: [...next.gameIds, ...store.get().gameIds] }),
  // The counted games stay, or an open end screen would count its game again
  clear: () => store.set({ ...EMPTY, gameIds: store.get().gameIds })
};
