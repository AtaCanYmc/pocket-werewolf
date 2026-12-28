import { getSupabaseCredentials } from '@/lib/supabase';

/** How each app names itself in the user agent. Messenger also carries the marks of Facebook. */
const APPS: [name: string, mark: RegExp][] = [
  ['Instagram', /Instagram/],
  ['Messenger', /MESSENGER|MessengerForiOS|MessengerLiteForiOS/],
  ['Facebook', /FBAN|FBAV|FB_IAB/],
  ['TikTok', /musical_ly|BytedanceWebview|TikTok|trill_/]
];

/**
 * The app whose own browser shows this page. An app can change its name at any time, and TikTok on
 * iPhones often gives none. Null then, and the page looks as in any browser.
 */
export const surroundingApp = (agent = navigator.userAgent): string | null =>
  APPS.find(([, mark]) => mark.test(agent))?.[0] ?? null;

/**
 * This page's address, to open it elsewhere. It keeps the invitation, the deck and the source of the
 * visit. A server of one's own is stored only in this browser, so it has to come along. The part after
 * a # stays behind: the game does not use it, and an intent: link has its own.
 */
export function addressToTakeAlong(): string {
  const address = new URL(window.location.href);
  address.hash = '';
  let hasCustomServer = false;
  try { hasCustomServer = Boolean(localStorage.getItem('PW_SUPABASE_URL')); } catch { /* ignore */ }
  if (hasCustomServer) {
    const { url, key } = getSupabaseCredentials();
    address.searchParams.set('sb_url', url);
    address.searchParams.set('sb_key', key);
  }
  return address.href;
}

/**
 * A link that asks the phone to open an address in its browser. Only Android documents its kind; the
 * others can stop working with any update of the app, and a page never learns whether they did. So
 * only a tap may follow it, next to steps that work by hand.
 */
export function browserLink(address: string, app: string | null, agent = navigator.userAgent): string {
  if (/Android/.test(agent)) {
    const { protocol } = new URL(address);
    return `intent://${address.slice(protocol.length + 2)}#Intent;scheme=${protocol.slice(0, -1)};action=android.intent.action.VIEW;category=android.intent.category.BROWSABLE;end`;
  }
  return app === 'Instagram' ? `instagram://extbrowser/?url=${encodeURIComponent(address)}` : `x-safari-${address}`;
}
