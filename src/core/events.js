/**
 * Tiny pub/sub bus. Systems talk through events instead of importing each other.
 */
export function createEventBus() {
  const listeners = new Map();

  return {
    on(type, handler) {
      if (!listeners.has(type)) listeners.set(type, new Set());
      listeners.get(type).add(handler);
      return () => listeners.get(type)?.delete(handler);
    },
    off(type, handler) {
      listeners.get(type)?.delete(handler);
    },
    emit(type, payload) {
      const set = listeners.get(type);
      if (!set) return;
      for (const handler of [...set]) handler(payload);
    },
    clear() {
      listeners.clear();
    },
  };
}
