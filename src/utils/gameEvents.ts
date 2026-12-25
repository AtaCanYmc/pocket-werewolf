import { GameLog, Player, Room } from '@/types/game';
import { isWinner } from '@/utils/playerStats';

type Translate = (key: string, replacements?: Record<string, string | number>) => string;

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
    player: event.player ?? ''
  });
  // An event newer than this version of the app
  return text === key ? log.message : text;
}

/** A room can play several games, and each one starts with a new log. */
export function currentGameId(room: Room | null, logs: GameLog[] | undefined): string {
  return logs?.find(log => log.event?.key === 'gameStarted')?.id ?? room?.id ?? '';
}

/** The key under `gameOver` for the sentence that says why the game ended. */
export function outcomeKey(room: Room | null): string {
  const oneNight = room?.settings?.mode === 'one_night';
  switch (room?.winner) {
    case 'evil': return oneNight ? 'werewolvesWonOneNight' : 'werewolvesWonSub';
    case 'good': return oneNight ? 'villagersWonOneNight' : 'villagersWonSub';
    case 'jester': return 'jesterWonSub';
    case 'serial_killer': return 'serialKillerWonSub';
    default: return 'nobodyWonSub';
  }
}

/** Who won without a side: the Jester or the Serial Killer. */
export function soloWinner(room: Room | null, players: Player[]): string {
  if (room?.winner !== 'jester' && room?.winner !== 'serial_killer') return '';
  return players.filter(p => isWinner(p, room.winner)).map(p => p.name).join(', ');
}

/** The living Survivors of a finished game, who win along with a side. */
export function winningSurvivors(room: Room | null, players: Player[]): string {
  if (room?.winner !== 'good' && room?.winner !== 'evil') return '';
  return players.filter(p => p.role === 'Survivor' && p.is_alive).map(p => p.name).join(', ');
}
