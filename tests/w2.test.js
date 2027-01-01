import { describe, expect, it } from 'vitest';
import { GAME_CONFIG } from '../src/config/gameConfig.js';
import { createRng } from '../src/core/rng.js';
import { generateTerrain } from '../src/terrain/generate.js';
import { createTank } from '../src/entities/tank.js';
import { createWorldCollision } from '../src/physics/collision.js';
import {
  applyCratePickup,
  dropCrate,
  objectsInBlast,
  spawnMapObjects,
  stepObjects,
} from '../src/game/objects.js';
import { createWallet } from '../src/game/economy.js';
import { killPlane, spawnWave } from '../src/game/planes.js';
import { createGame } from '../src/game/game.js';

const config = GAME_CONFIG;

function island(seed) {
  const rng = createRng(seed);
  const generated = generateTerrain(rng, config);
  const player = createTank({
    id: 'player',
    side: 'player',
    x: config.terrain.playerSpawnX,
    mask: generated.mask,
    config,
    angleDeg: 45,
  });
  const ai = createTank({
    id: 'ai',
    side: 'ai',
    x: config.terrain.aiSpawnX,
    mask: generated.mask,
    config,
    angleDeg: 135,
  });
  return { rng, ...generated, tanks: [player, ai] };
}

describe('W2 map objects', () => {
  it('places barrels, mines, and scenery on island land', () => {
    const { rng, mask, waterY, tanks } = island('w2-spawn');
    const objects = spawnMapObjects(rng, mask, config, waterY, tanks);
    expect(objects.filter((o) => o.kind === 'barrel')).toHaveLength(config.objects.barrelCount);
    expect(objects.filter((o) => o.kind === 'mine')).toHaveLength(config.objects.mineCount);
    expect(objects.some((o) => ['tree', 'rock', 'sign', 'car'].includes(o.kind))).toBe(true);
    for (const obj of objects) {
      expect(obj.y).toBeLessThan(waterY);
      expect(mask.surfaceY(obj.x)).toBeLessThan(waterY);
    }
  });

  it('finds a second barrel inside a barrel blast for chain reactions', () => {
    const objects = [
      { id: 'a', kind: 'barrel', x: 400, y: 400, radius: 13, alive: true },
      { id: 'b', kind: 'barrel', x: 430, y: 400, radius: 13, alive: true },
    ];
    const hit = objectsInBlast(objects, { x: 400, y: 400 }, config.objects.barrelWeapon.craterRadius);
    expect(hit.map((o) => o.id).sort()).toEqual(['a', 'b']);
  });

  it('arms a mine after 2s and blows when a tank stays close', () => {
    const { mask, waterY, tanks } = island('w2-mine');
    const mine = {
      id: 'mine-0',
      kind: 'mine',
      x: tanks[0].x + 10,
      y: tanks[0].y,
      radius: 9,
      alive: true,
      age: 0,
      armed: false,
      fuse: 0,
      ticking: false,
      blown: false,
    };
    const early = stepObjects([mine], 1.0, {
      mask, tanks, wind: 0, config, waterY,
    });
    expect(mine.armed).toBe(false);
    expect(early.some((e) => e.type === 'mineBlow')).toBe(false);

    stepObjects([mine], 1.1, { mask, tanks, wind: 0, config, waterY });
    expect(mine.armed).toBe(true);
    expect(mine.ticking).toBe(true);

    const blown = stepObjects([mine], config.objects.mineTickSeconds + 0.05, {
      mask, tanks, wind: 0, config, waterY,
    });
    expect(blown.some((e) => e.type === 'mineBlow')).toBe(true);
  });

  it('heals a tank that collects a health crate', () => {
    const tank = { hp: 40, maxHp: 100 };
    const wallet = createWallet(config);
    const result = applyCratePickup({ crateKind: 'health' }, tank, wallet, config);
    expect(result.kind).toBe('health');
    expect(tank.hp).toBe(40 + config.objects.healthHeal);
  });

  it('lets a shell hit a crate and a blocking tree', () => {
    const { mask, tanks } = island('w2-hit');
    const crate = {
      id: 'crate-1', kind: 'crate', crateKind: 'coin', x: 700, y: 200, radius: 15, alive: true, chute: true,
    };
    const tree = {
      id: 'tree-1', kind: 'tree', x: 760, y: 300, radius: 16, alive: true,
    };
    const collision = createWorldCollision({
      mask,
      tanks,
      ownerId: 'player',
      config,
      armed: { ready: true },
      objects: [crate, tree],
    });
    expect(collision.hitTest({ x: 680, y: 200 }, { x: 710, y: 200 })?.type).toBe('object');
    expect(collision.hitTest({ x: 740, y: 300 }, { x: 770, y: 300 })?.objectId).toBe('tree-1');
  });

  it('drops a parachute crate at turn start', () => {
    const game = createGame({ seed: 'w2-crate', config });
    game.startMatch();
    expect(game.objects.some((o) => o.kind === 'barrel')).toBe(true);
    const { mask, waterY } = island('w2-crate');
    const objects = [];
    const crate = dropCrate(createRng('crate'), mask, config, waterY, objects);
    expect(crate.chute).toBe(true);
    expect(crate.falling).toBe(true);
  });
});

describe('W2 planes and coins', () => {
  it('spawns a wave and awards coins for a plane kill', () => {
    const wave = spawnWave(createRng('wave-1'), config);
    expect(wave.planes.length).toBeGreaterThanOrEqual(config.waves.minPlanes);
    expect(wave.planes.length).toBeLessThanOrEqual(config.waves.maxPlanes);
    const plane = wave.planes[0];
    const result = killPlane(plane, wave, config);
    expect(plane.alive).toBe(false);
    expect(result.coins).toBeGreaterThan(0);
  });
});
