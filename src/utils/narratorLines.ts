import recordings from '@/config/narratorRecordings.json';
import { GameLog, GameEvent, LanguageCode } from '@/types/game';
import { Translate } from '@/utils/gameEvents';

/** How many versions of each line of docs/NARRATOR_SCRIPT.md are in `public/narrator`. */
const VERSIONS: Partial<Record<LanguageCode, Record<string, number>>> = recordings;

/** A recorded line, and what the phone's own voice reads after it. */
export interface RecordedLine {
  id: string;
  after?: string;
}

const withRole = (event: GameEvent, t: Translate) =>
  `${event.player ?? ''}${event.role ? ` (${t(`roles.${event.role}.name`)})` : ''}`;
const player = (event: GameEvent) => event.player ?? '';

/** Openings: these recordings stop where a name, a number or a player's own words follow. */
const AFTER: Record<string, (event: GameEvent, t: Translate) => string> = {
  killedAtNight: player,
  executed: withRole,
  hunterShot: withRole,
  heartbreak: withRole,
  mayorRevealed: player,
  botTookOver: player,
  accused: player,
  verdictOpens: player,
  acquitted: player,
  runoff: event => event.players ?? '',
  lastWord: event => `${player(event)}: ${event.words ?? ''}`,
  snowTracks: event => String(event.count ?? 0)
};

/** The recorded line for a game event. */
export function lineForLog({ event }: GameLog, t: Translate): RecordedLine | undefined {
  return event ? { id: event.key, after: AFTER[event.key]?.(event, t) } : undefined;
}

/** The recorded line for a sentence that says why the game ended. `winner` is who won without a side. */
export const lineForOutcome = (outcomeKey: string, winner: string): RecordedLine =>
  ({ id: outcomeKey.replace(/Sub$/, ''), after: winner || undefined });

/** The file of one of the versions of a line, or null where the phone has to read it. */
export function recordingPath(id: string, language: LanguageCode): string | null {
  const versions = VERSIONS[language]?.[id];
  if (!versions) return null;
  const version = 1 + Math.floor(Math.random() * versions);
  return `narrator/${language}/${id}${version > 1 ? `-${version}` : ''}.m4a`;
}
