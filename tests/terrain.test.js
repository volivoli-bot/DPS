import { describe, expect, it } from 'vitest';
import { GAME_CONFIG } from '../src/config/gameConfig.js';
import { createRng } from '../src/core/rng.js';
import { generateTerrain } from '../src/terrain/generate.js';
import { createTerrainMask } from '../src/terrain/mask.js';
import { restY, settleTank } from '../src/terrain/settle.js';
import { createTank } from '../src/entities/tank.js';

const config = GAME_CONFIG;

describe('terrain generation', () => {
  it('is deterministic for a seed', () => {
    const a = generateTerrain(createRng('seed-1'), config);
    const b = generateTerrain(createRng('seed-1'), config);
    expect(Array.from(a.mask.data)).toEqual(Array.from(b.mask.data));
  });

  it('changes with the seed', () => {
    const a = generateTerrain(createRng('seed-1'), config);
    const b = generateTerrain(createRng('seed-2'), config);
    expect(Array.from(a.mask.data)).not.toEqual(Array.from(b.mask.data));
  });
});

describe('craters and settle', () => {
  it('carves a circular hole', () => {
    const mask = createTerrainMask(200, 200);
    mask.fillFromHeights(new Float32Array(200).fill(80));
    const before = mask.data.reduce((s, v) => s + v, 0);
    mask.carveCircle(100, 80, 16);
    const after = mask.data.reduce((s, v) => s + v, 0);
    expect(after).toBeLessThan(before);
    expect(mask.isSolid(100, 80)).toBe(false);
    expect(mask.isSolid(100, 80 + 20)).toBe(true);
  });

  it('drops a tank onto the crater floor instead of leaving it floating', () => {
    const mask = createTerrainMask(config.world.width, config.world.height);
    mask.fillFromHeights(new Float32Array(config.world.width).fill(400));
    const tank = createTank({
      id: 'player',
      x: 300,
      mask,
      config,
      angleDeg: 45,
    });
    const startY = tank.y;
    mask.carveCircle(300, 400, 40);
    mask.collapseColumns();
    const result = settleTank(tank, mask, config);
    expect(result.offMap).toBe(false);
    expect(tank.y).toBeGreaterThan(startY);
    expect(tank.y).toBe(restY(mask, tank.x, config));
    const foot = tank.y + config.tank.groundOffset;
    const half = config.tank.width * 0.45;
    const supported = [-half, -half / 2, 0, half / 2, half].some((dx) => mask.isSolidAt(tank.x + dx, foot));
    expect(supported).toBe(true);
  });

  it('drops a tank into a crater wider than the hull', () => {
    const mask = createTerrainMask(config.world.width, config.world.height);
    mask.fillFromHeights(new Float32Array(config.world.width).fill(400));
    const tank = createTank({
      id: 'player',
      x: 300,
      mask,
      config,
      angleDeg: 45,
    });
    mask.carveCircle(300, 400, 70);
    mask.collapseColumns();
    settleTank(tank, mask, config);
    expect(tank.y).toBeGreaterThan(400);
    expect(tank.y).toBe(restY(mask, tank.x, config));
  });
});
