import { middleCount } from '@/config/houseRules';
import { GameLog, Player, Room } from '@/types/game';
import { isWinner } from '@/utils/isWinner';

export type Translate = (key: string, replacements?: Record<string, string | number>) => string;

/** The text of a game event in the player's language. */
export function describeLog(log: GameLog, t: Translate): string {
  const { event } = log;
  if (!event) return log.message;

  const key = `events.${event.key}`;
  const text = t(key, {
    round: log.round,
    votes: event.votes ?? 0,
    count: event.count ?? 0,
    role: event.role ? ` (${t(`roles.${event.role}.name`)})` : '',
    player: event.player ?? '',
    players: event.players ?? '',
    // Last, because a player wrote this and it may contain anything
    words: event.words ?? ''
  });
  // An event newer than this version of the app
  return text === key ? log.message : text;
}

/** A room can play several games, and each one starts with a new log. */
export function currentGameId(room: Room | null, logs: GameLog[] | undefined): string {
  return logs?.find(log => log.event?.key === 'gameStarted')?.id ?? room?.id ?? '';
}

/** What the village is told about a death of the night */
export const DEATH_REASONS: Record<string, string> = {
  night_kill: 'dawn.wolfKillReason',
  witch_poison: 'dawn.witchKillReason',
  hunter_shot: 'dawn.hunterKillReason',
  heartbreak: 'dawn.heartbreakReason',
  serial_kill: 'dawn.serialKillReason'
};

/** Whom the village finds dead in the morning. */
export const deadAtDawn = (room: Room, players: Player[]): Player[] =>
  players.filter(p => !p.is_alive && p.death_round === (room.round || 1) && p.death_reason && DEATH_REASONS[p.death_reason]);

/** The key under `gameOver` for the winner. */
export const winnerKey = (room: Pick<Room, 'winner'> | null): string => ({
  evil: 'werewolvesWon', good: 'villagersWon', jester: 'jesterWon', serial_killer: 'serialKillerWon', white_wolf: 'whiteWolfWon', draw: 'nobodyWon'
})[room?.winner ?? 'draw'];

/** The key under `gameOver` for the sentence that says why the game ended. */
export function outcomeKey(room: Room | null, players: Player[]): string {
  const oneNight = room?.settings?.mode === 'one_night';
  // With cards in the middle, there may have been no wolf to catch
  if (middleCount(room?.settings) > 0 && players.some(p => p.is_alive) && !players.some(p => p.team === 'evil')) {
    if (room?.winner === 'good') return 'villagersWonNoWolf';
    if (room?.winner === 'draw') return 'nobodyWonNoWolf';
  }
  switch (room?.winner) {
    case 'evil': return oneNight ? 'werewolvesWonOneNight' : 'werewolvesWonSub';
    case 'good': return oneNight ? 'villagersWonOneNight' : 'villagersWonSub';
    case 'jester': return 'jesterWonSub';
    case 'serial_killer': return 'serialKillerWonSub';
    case 'white_wolf': return 'whiteWolfWonSub';
    default: return 'nobodyWonSub';
  }
}

/** Whether a wolf won, so the last page belongs to the night. */
export const isWolfVictory = (room: Pick<Room, 'winner'> | null): boolean => room?.winner === 'evil' || room?.winner === 'white_wolf';

/** Who won without a side: the Jester, the Serial Killer or the White Wolf. */
export function soloWinner(room: Room | null, players: Player[]): string {
  if (room?.winner !== 'jester' && room?.winner !== 'serial_killer' && room?.winner !== 'white_wolf') return '';
  return players.filter(p => isWinner(p, room.winner)).map(p => p.name).join(', ');
}

/** The living Survivors of a finished game, who win along with a side. */
export function winningSurvivors(room: Room | null, players: Player[]): string {
  if (room?.winner !== 'good' && room?.winner !== 'evil') return '';
  return players.filter(p => p.role === 'Survivor' && p.is_alive).map(p => p.name).join(', ');
}
