import { UserProfile } from '@/types/game';

/**
 * User Session and Profile Management (LocalStorage)
 */

export const AVATARS: string[] = ['🐺', '🧙‍♀️', '🧛', '🕵️', '👨‍🌾', '🛡️', '🌙', '⚔️', '🔮', '🦇', '🔥', '👑'];

const ADJECTIVES: string[] = ['Shadow', 'Silent', 'Mystic', 'Brave', 'Clever', 'Fearless', 'Night', 'Loyal', 'Swift', 'Dark'];
const NOUNS: string[] = ['Wolf', 'Villager', 'Hunter', 'Seer', 'Witch', 'Doctor', 'Knight', 'Guardian', 'Ranger', 'Watcher'];

export function generateRandomName(): string {
  const adj = ADJECTIVES[Math.floor(Math.random() * ADJECTIVES.length)];
  const noun = NOUNS[Math.floor(Math.random() * NOUNS.length)];
  const num = Math.floor(Math.random() * 90 + 10);
  return `${adj}${noun}${num}`;
}

/** Whether the player has ever entered a name, and not just got an invented one. */
export const hasChosenName = (): boolean => {
  try {
    return Boolean(localStorage.getItem('PW_PLAYER_NAME'));
  } catch {
    return false;
  }
};

export function getStoredProfile(): UserProfile {
  try {
    const name = localStorage.getItem('PW_PLAYER_NAME') || generateRandomName();
    const avatar = localStorage.getItem('PW_PLAYER_AVATAR') || AVATARS[Math.floor(Math.random() * AVATARS.length)];
    return { name, avatar };
  } catch {
    return { name: generateRandomName(), avatar: AVATARS[0] };
  }
}

export function saveStoredProfile(name: string, avatar: string): void {
  try {
    if (name) localStorage.setItem('PW_PLAYER_NAME', name.trim());
    if (avatar) localStorage.setItem('PW_PLAYER_AVATAR', avatar);
  } catch {
    // Ignore storage quota or restricted WebView errors
  }
}

const ADMIN_PASSWORD_KEY = 'PW_ADMIN_PASSWORD';

/** The password for creating rooms on this server, kept until the tab closes. Empty if none was needed. */
export function getAdminPassword(): string {
  try {
    return sessionStorage.getItem(ADMIN_PASSWORD_KEY) ?? '';
  } catch {
    return '';
  }
}

export function saveAdminPassword(password: string): void {
  try {
    sessionStorage.setItem(ADMIN_PASSWORD_KEY, password);
  } catch {
    // Ignore storage quota or restricted WebView errors
  }
}

const ACTIVE_ROOM_KEY = 'PW_ACTIVE_ROOM';
/** Older rooms are not reopened by themselves; the database deletes stale lobbies at the same age. */
export const ACTIVE_ROOM_MAX_AGE_MS = 6 * 60 * 60 * 1000;

export interface ActiveRoom {
  id: string;
  code: string;
  sessionId: string;
}

/**
 * Remembers the room this browser is in, so a reload can return to it. Takes a used
 * invite or deck out of the address, or it would keep the reload from doing so.
 */
export function saveActiveRoom(room: ActiveRoom): void {
  const url = new URL(window.location.href);
  if (url.searchParams.has('code') || url.searchParams.has('deck')) {
    for (const used of ['code', 'deck', 'rules', 'name']) url.searchParams.delete(used);
    window.history.replaceState(window.history.state, '', url);
  }
  try {
    localStorage.setItem(ACTIVE_ROOM_KEY, JSON.stringify({ ...room, savedAt: Date.now() }));
  } catch {
    // Ignore storage quota or restricted WebView errors
  }
}

export function forgetActiveRoom(): void {
  try {
    localStorage.removeItem(ACTIVE_ROOM_KEY);
  } catch {
    // Ignore restricted WebView errors
  }
}

/** The room this browser was in last, whatever the page was opened with. */
export function getSavedRoom(): ActiveRoom | null {
  try {
    const saved = JSON.parse(localStorage.getItem(ACTIVE_ROOM_KEY) ?? 'null') as (ActiveRoom & { savedAt: number }) | null;
    return saved?.id && saved.sessionId && Date.now() - saved.savedAt <= ACTIVE_ROOM_MAX_AGE_MS ? saved : null;
  } catch {
    return null;
  }
}

/** The room to return to, unless the page was opened with an invite to another one or with a deck for a new one. */
export function getActiveRoom(): ActiveRoom | null {
  const saved = getSavedRoom();
  const address = new URLSearchParams(window.location.search);
  if (address.has('deck')) return null;
  const invitedTo = address.get('code')?.toUpperCase();
  return invitedTo && invitedTo !== saved?.code ? null : saved;
}
