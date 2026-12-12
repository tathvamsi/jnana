/** A small per-lesson localStorage store that React can subscribe to. */
type Backend = Pick<Storage, "getItem" | "setItem" | "removeItem">;

export function createStore<T>(
  storage: () => Backend,
  keyFor: (lessonId: string) => string,
  isValid: (value: unknown) => value is T,
) {
  // Also holds the value when storage is full or blocked.
  const cache = new Map<string, T | null>();
  const listeners = new Set<() => void>();

  const read = (key: string): T | null => {
    try {
      const value: unknown = JSON.parse(storage().getItem(key) ?? "null");
      return isValid(value) ? value : null;
    } catch {
      return null;
    }
  };

  const set = (lessonId: string, value: T | null) => {
    cache.set(lessonId, value);
    try {
      if (value === null) storage().removeItem(keyFor(lessonId));
      else storage().setItem(keyFor(lessonId), JSON.stringify(value));
    } catch {}
    listeners.forEach((listener) => listener());
  };

  return {
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => void listeners.delete(listener);
    },
    load(lessonId: string): T | null {
      let value = cache.get(lessonId);
      if (value === undefined) {
        value = read(keyFor(lessonId));
        cache.set(lessonId, value);
      }
      return value;
    },
    save: (lessonId: string, value: T) => set(lessonId, value),
    clear: (lessonId: string) => set(lessonId, null),
  };
}
