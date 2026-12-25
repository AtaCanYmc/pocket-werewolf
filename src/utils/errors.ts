/**
 * Pocket Werewolf - Strict Type & Error Narrowing Utilities
 */

import { errorTexts } from '@/i18n/errorTexts';

const errors = errorTexts as typeof errorTexts & Record<string, string>;

/** Whether the database says the player was removed or the room no longer exists. */
export function isNotInRoom(err: unknown): boolean {
  return err instanceof Error && err.message === errors.notInRoom;
}

/** Whether the server refuses every request because it has used up its plan. */
export function isServerFull(err: unknown): boolean {
  return err instanceof Error && err.message === errors.serverFull;
}

/** Whether joining failed because the room's password is missing or wrong. */
export function needsRoomPassword(err: unknown): boolean {
  return err instanceof Error && [errors.roomPasswordNeeded, errors.roomPasswordWrong].includes(err.message);
}

export interface PostgrestErrorLike {
  message: string;
  details?: string;
  hint?: string;
  code?: string;
}

/**
 * Type guard to check if an unknown error object is a Postgrest / Supabase error.
 */
export function isPostgrestError(err: unknown): err is PostgrestErrorLike {
  return (
    typeof err === 'object' &&
    err !== null &&
    'message' in err &&
    typeof (err as Record<string, unknown>).message === 'string'
  );
}

/**
 * Standardizes and extracts user-friendly error messages from unknown catch targets.
 */
export function formatErrorMessage(err: unknown): string {
  if (!err) return errors.unknown;

  if (typeof err === 'string') {
    return normalizeNetworkError(err);
  }

  if (err instanceof Error) {
    return normalizeNetworkError(err.message);
  }

  if (isPostgrestError(err)) {
    return normalizeNetworkError(err.message);
  }

  return errors.unknown;
}

function normalizeNetworkError(msg: string): string {
  const lower = msg.toLowerCase();
  if (
    msg.includes('410') ||
    lower.includes('preflight') ||
    lower.includes('failed to fetch') ||
    lower.includes('load failed') ||
    lower.includes('networkerror') ||
    lower.includes('request timed out') ||
    lower.includes('access control checks')
  ) {
    return errors.unreachable;
  }
  return msg;
}

/** Shows a known error in the player's language, and any other as it is. */
export function translateError(message: string, t: (key: string) => string): string {
  const key = Object.keys(errors).find((k) => errors[k] === message);
  return key ? t(`errors.${key}`) : message;
}
