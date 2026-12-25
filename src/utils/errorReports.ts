import { callRpc, getSupabase } from '@/lib/supabase';
import { errorTexts } from '@/i18n/errorTexts';
import { RoomStatus } from '@/types/game';
import { formatErrorMessage } from '@/utils/errors';
import { logger } from '@/utils/logger';
import { countError } from '@/utils/measure';

/** One broken page can fail again and again. */
const MAX_REPORTS = 5;
const sent = new Set<string>();
let phase: RoomStatus | 'menu' = 'menu';

/** Call with the status of the room before it is drawn, as drawing it may fail. */
export function notePhase(status: RoomStatus | undefined): void {
  phase = status ?? 'menu';
}

/** The first line of this app in the stack, such as "assets/index-abc.js:1:234". */
export function placeOf(error: Error): string | null {
  const start = error.stack?.indexOf(window.location.origin) ?? -1;
  if (start < 0) return null;
  const [address] = error.stack!.slice(start).split(/[\s)]/, 1);
  return address.replace(window.location.origin, '').replace(/^\/+/, '').replace(/\?[^:]*/, '');
}

function browserName(): string {
  const agent = navigator.userAgent;
  const system = /iPhone|iPad/.test(agent) ? 'iOS' : /Android/.test(agent) ? 'Android' : 'desktop';
  const browser = /Firefox|FxiOS/.test(agent) ? 'Firefox' : /Chrome|CriOS/.test(agent) ? 'Chrome' : /Safari/.test(agent) ? 'Safari' : 'other';
  return `${browser} on ${system}`;
}

/**
 * Tells the project about a mistake in the code: what failed, where, in which version,
 * phase and browser. Never who, in which room, or what was written.
 */
export async function reportError(error: unknown): Promise<void> {
  try {
    if (!(error instanceof Error) || formatErrorMessage(error) === errorTexts.unreachable) return;
    const place = placeOf(error);
    // Without a line of this app it comes from an extension of the browser
    if (!place) return;
    // Quoted text can come from the game, such as a name in an answer that could not be read
    const message = `${error.name}: ${error.message}`.replace(/"[^"]*"/g, '"…"').replace(/https?:\S+/g, '(address)');
    if (sent.size >= MAX_REPORTS || sent.has(message + place)) return;
    sent.add(message + place);

    countError(error, place, phase, browserName());

    // Nobody becomes a user only to report an error
    const session = await getSupabase()?.auth.getSession();
    if (!session?.data.session) return;
    await callRpc('report_error', {
      p_message: message, p_place: place, p_version: import.meta.env.VITE_APP_VERSION ?? 'dev', p_phase: phase, p_browser: browserName()
    });
  } catch (err: unknown) {
    logger.debug('Could not report an error:', err);
  }
}

/** Also reports what fails outside of drawing a page. */
export function watchForErrors(): void {
  window.addEventListener('error', event => { void reportError(event.error); });
  window.addEventListener('unhandledrejection', event => { void reportError(event.reason); });
}
