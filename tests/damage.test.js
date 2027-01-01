import { describe, expect, it } from 'vitest';
import { GAME_CONFIG } from '../src/config/gameConfig.js';
import { applyExplosionDamage, explosionDamage } from '../src/game/damage.js';

const config = GAME_CONFIG;
const weapon = config.weapon.standard;

describe('explosion damage', () => {
  it('is max at the center and zero at/beyond the radius', () => {
    expect(explosionDamage(0, weapon, config)).toBeGreaterThan(weapon.maxDamage);
    expect(explosionDamage(weapon.craterRadius, weapon, config)).toBe(0);
    expect(explosionDamage(weapon.craterRadius + 10, weapon, config)).toBe(0);
  });

  it('falls off with distance', () => {
    const near = explosionDamage(8, weapon, config);
    const mid = explosionDamage(weapon.craterRadius * 0.5, weapon, config);
    const far = explosionDamage(weapon.craterRadius * 0.9, weapon, config);
    expect(near).toBeGreaterThan(mid);
    expect(mid).toBeGreaterThan(far);
    expect(far).toBeGreaterThan(0);
  });

  it('applies damage to tanks and can kill', () => {
    const tanks = [
      { id: 'player', x: 100, y: 100, hp: 20, alive: true },
      { id: 'ai', x: 400, y: 100, hp: 100, alive: true },
    ];
    const results = applyExplosionDamage(tanks, { x: 100, y: 100 }, weapon, config);
    expect(results[0].damage).toBeGreaterThan(0);
    expect(tanks[0].hp).toBe(0);
    expect(tanks[0].alive).toBe(false);
    expect(tanks[1].hp).toBe(100);
  });
});
