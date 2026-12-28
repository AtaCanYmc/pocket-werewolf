import { afterEach, describe, expect, it, vi } from 'vitest';
import { createLocalStore } from '@/utils/localStore';

describe('createLocalStore resilience', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    localStorage.clear();
  });

  it.each(['{corrupt', '[1,2,3]', '42', 'null', '"text"'])(
    'falls back to initial state when localStorage contains invalid shape: %s',
    raw => {
      localStorage.setItem('PW_TEST_STORE', raw);
      const store = createLocalStore('PW_TEST_STORE', { count: 0, label: 'ok' });
      expect(store.get()).toEqual({ count: 0, label: 'ok' });
    }
  );

  it('keeps working in memory when localStorage.setItem throws QuotaExceededError', () => {
    const store = createLocalStore('PW_TEST_QUOTA', { count: 0 });
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new DOMException('Quota exceeded', 'QuotaExceededError');
    });
    expect(() => store.set({ count: 5 })).not.toThrow();
    expect(store.get()).toEqual({ count: 5 });
  });

  it('syncs on storage events for its own key and ignores unrelated keys', () => {
    const store = createLocalStore('PW_TEST_SYNC', { count: 1 });
    localStorage.setItem('PW_TEST_SYNC', JSON.stringify({ count: 9 }));
    window.dispatchEvent(new StorageEvent('storage', { key: 'OTHER_KEY' }));
    expect(store.get()).toEqual({ count: 1 });
    window.dispatchEvent(new StorageEvent('storage', { key: 'PW_TEST_SYNC' }));
    expect(store.get()).toEqual({ count: 9 });
  });
});
