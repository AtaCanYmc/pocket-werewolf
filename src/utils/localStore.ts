import { useSyncExternalStore } from 'react';

/** A value kept in this browser and shared by all components and tabs. */
export function createLocalStore<T extends object>(storageKey: string, initial: T) {
  const listeners = new Set<() => void>();
  const notifyAll = () => listeners.forEach(notify => notify());
  const load = (): T => {
    try {
      const parsed: unknown = JSON.parse(localStorage.getItem(storageKey) ?? '{}');
      return parsed && typeof parsed === 'object' && !Array.isArray(parsed)
        ? { ...initial, ...(parsed as Partial<T>) }
        : initial;
    } catch {
      return initial;
    }
  };
  let current = load();

  // Another tab changed the value. Without this, the next change here would overwrite it.
  // There are no tabs where `npm run player` runs this in Node.
  if (typeof window !== 'undefined') window.addEventListener('storage', e => {
    if (e.key !== storageKey && e.key !== null) return;
    current = load();
    notifyAll();
  });

  const subscribe = (notify: () => void) => {
    listeners.add(notify);
    return () => { listeners.delete(notify); };
  };

  return {
    get: () => current,
    set: (next: T) => {
      current = next;
      try {
        localStorage.setItem(storageKey, JSON.stringify(next));
      } catch {
        // Private browsing or full storage quota: keep in-memory state working
      }
      notifyAll();
    },
    use: () => useSyncExternalStore(subscribe, () => current)
  };
}
