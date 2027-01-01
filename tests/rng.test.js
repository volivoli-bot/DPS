import { describe, expect, it } from 'vitest';
import { createRng, hashSeed, seedFromSearch } from '../src/core/rng.js';

describe('seeded RNG', () => {
  it('replays the same sequence for the same seed', () => {
    const a = createRng('alpha');
    const b = createRng('alpha');
    const seqA = Array.from({ length: 8 }, () => a.next());
    const seqB = Array.from({ length: 8 }, () => b.next());
    expect(seqA).toEqual(seqB);
  });

  it('diverges for different seeds', () => {
    const a = createRng('alpha');
    const b = createRng('beta');
    expect(a.next()).not.toBe(b.next());
  });

  it('reads ?seed= from the query string', () => {
    expect(seedFromSearch('?seed=crater-9', 'fallback')).toBe('crater-9');
    expect(seedFromSearch('', 'fallback')).toBe('fallback');
  });

  it('hashes seeds stably', () => {
    expect(hashSeed('dps')).toBe(hashSeed('dps'));
  });
});
