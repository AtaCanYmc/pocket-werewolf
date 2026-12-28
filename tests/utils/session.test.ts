import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  ACTIVE_ROOM_MAX_AGE_MS, AVATARS, forgetActiveRoom, getActiveRoom, getSavedRoom, getStoredProfile, hasChosenName, saveActiveRoom, saveStoredProfile
} from '@/utils/session';

const room = { id: 'r', code: 'WOLF', sessionId: 's' };
const openWith = (address: string) => window.history.replaceState({ page: 1 }, '', address);

beforeEach(() => {
  localStorage.clear();
  openWith('/');
});
afterEach(() => { vi.useRealTimers(); });

it('invents a name and a head for a new player, and keeps the ones they choose', () => {
  expect(getStoredProfile().name).toMatch(/^[A-Z][a-z]+[A-Z][a-z]+\d\d$/);
  expect(AVATARS).toContain(getStoredProfile().avatar);
  expect(hasChosenName()).toBe(false);
  saveStoredProfile(' Ada ', '🐺');
  expect(getStoredProfile()).toEqual({ name: 'Ada', avatar: '🐺' });
  expect(hasChosenName()).toBe(true);
  saveStoredProfile('', '');
  expect(getStoredProfile()).toEqual({ name: 'Ada', avatar: '🐺' });
});

describe('the room to return to', () => {
  it('is kept until it is left or too old', () => {
    vi.useFakeTimers();
    saveActiveRoom(room);
    expect(getActiveRoom()).toMatchObject(room);
    vi.advanceTimersByTime(ACTIVE_ROOM_MAX_AGE_MS + 1);
    expect(getSavedRoom()).toBeNull();
    saveActiveRoom(room);
    forgetActiveRoom();
    expect(getActiveRoom()).toBeNull();
  });

  it('gives way to an invite to another room and to a deck for a new one', () => {
    saveActiveRoom(room);
    openWith('/?code=wolf');
    expect(getActiveRoom()).toMatchObject(room);
    openWith('/?code=DOGS');
    expect(getActiveRoom()).toBeNull();
    openWith('/?deck=x');
    expect(getActiveRoom()).toBeNull();
    expect(getSavedRoom()).toMatchObject(room);
  });

  it('takes a used invite out of the address and leaves the rest', () => {
    openWith('/?code=WOLF&name=Friday&utm_source=ig');
    saveActiveRoom(room);
    expect(window.location.search).toBe('?utm_source=ig');
    expect(window.history.state).toEqual({ page: 1 });
  });

  it('is nothing when the browser holds something unreadable', () => {
    localStorage.setItem('PW_ACTIVE_ROOM', '{oops');
    expect(getActiveRoom()).toBeNull();
  });

  it('survives QuotaExceededError and SecurityError in restricted WebViews', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new DOMException('Denied', 'SecurityError');
    });
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new DOMException('Full', 'QuotaExceededError');
    });
    vi.spyOn(Storage.prototype, 'removeItem').mockImplementation(() => {
      throw new DOMException('Denied', 'SecurityError');
    });
    expect(hasChosenName()).toBe(false);
    expect(getStoredProfile().name).toMatch(/^[A-Z][a-z]+[A-Z][a-z]+\d\d$/);
    expect(() => saveStoredProfile('Ada', '🐺')).not.toThrow();
    expect(() => saveActiveRoom(room)).not.toThrow();
    expect(() => forgetActiveRoom()).not.toThrow();
    vi.restoreAllMocks();
  });
});
