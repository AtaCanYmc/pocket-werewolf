import { GameLog } from '@/types/game';

type Translate = (key: string, replacements?: Record<string, string | number>) => string;

/** The text of a game event in the player's language. */
export function describeLog(log: GameLog, t: Translate): string {
  const { event } = log;
  if (!event) return log.message;

  const key = `events.${event.key}`;
  const text = t(key, {
    round: log.round,
    votes: event.votes ?? 0,
    role: event.role ? ` (${t(`roles.${event.role}.name`)})` : '',
    player: event.player ?? ''
  });
  // An event newer than this version of the app
  return text === key ? log.message : text;
}
