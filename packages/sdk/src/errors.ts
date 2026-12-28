import { errorTexts } from '@/i18n/errorTexts';
import { isNotInRoom } from '@/utils/errors';

export type PlayerErrorCode =
  | 'AUTH' | 'AI_DISABLED' | 'SCHEMA' | 'INVALID_INPUT' | 'INVALID_VIEW' | 'INVALID_MOVE'
  | 'STALE_VIEW' | 'TIMEOUT' | 'DISCONNECTED' | 'ABORTED' | 'BUSY' | 'CLOSED' | 'NOT_JOINED' | 'REJECTED';

export class PlayerError extends Error {
  constructor(
    readonly code: PlayerErrorCode,
    readonly operation: string,
    message: string,
    readonly retryable = false
  ) {
    super(message);
    this.name = 'PlayerError';
  }
}

export function playerError(error: unknown, operation: string): PlayerError {
  if (error instanceof PlayerError) return error;
  if (isNotInRoom(error)) return new PlayerError('NOT_JOINED', operation, errorTexts.notInRoom);
  if (error instanceof Error && error.message === errorTexts.aiNotAllowed) {
    return new PlayerError('AI_DISABLED', operation, error.message);
  }
  // A remote endpoint can put arbitrary data in a database or proxy error.
  const known = Object.values(errorTexts).find(message => error instanceof Error && error.message === message);
  return new PlayerError('REJECTED', operation, known || 'The server refused the request.');
}
