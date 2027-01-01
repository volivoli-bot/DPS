/**
 * Deterministic mulberry32 RNG. Same seed always yields the same sequence.
 */
export function hashSeed(value) {
  const str = String(value ?? '');
  let h = 2166136261;
  for (let i = 0; i < str.length; i += 1) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function createRng(seed) {
  let state = hashSeed(seed) || 1;
  const api = {
    seed: String(seed),
    next() {
      state |= 0;
      state = (state + 0x6d2b79f5) | 0;
      let t = Math.imul(state ^ (state >>> 15), 1 | state);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    },
    range(min, max) {
      return min + (max - min) * api.next();
    },
    int(min, max) {
      return Math.floor(api.range(min, max + 1));
    },
    pick(list) {
      return list[Math.floor(api.next() * list.length)];
    },
    signed(magnitude) {
      return (api.next() * 2 - 1) * magnitude;
    },
  };
  return api;
}

export function seedFromSearch(search, fallback) {
  const params = new URLSearchParams(search.startsWith('?') ? search : `?${search}`);
  const raw = params.get('seed');
  if (raw && raw.trim()) return raw.trim();
  return fallback;
}

export function randomSeedString() {
  const n = Math.floor(Math.random() * 1e9);
  return n.toString(36);
}
