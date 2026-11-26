/**
 * A tiny module-level store for useSyncExternalStore, holding state loaded from the API.
 * `onFirstSubscribe` runs once in the browser, when the first component mounts.
 * The server snapshot is always `initial`, so hydration never mismatches.
 */
export function createRemoteStore<T>(initial: T, onFirstSubscribe?: () => void) {
  let state = initial;
  let started = false;
  const listeners = new Set<() => void>();

  function read() {
    return state;
  }

  function set(next: T | ((current: T) => T)) {
    state = typeof next === "function" ? (next as (current: T) => T)(state) : next;
    listeners.forEach((listener) => listener());
  }

  function subscribe(listener: () => void) {
    listeners.add(listener);
    if (!started) {
      started = true;
      onFirstSubscribe?.();
    }
    return () => {
      listeners.delete(listener);
    };
  }

  return { read, set, subscribe, getServerSnapshot: () => initial };
}
