import { describe, expect, it } from 'vitest';
import { GAME_CONFIG, cloneConfig } from '../src/config/gameConfig.js';
import { createRng } from '../src/core/rng.js';
import { generateTerrain } from '../src/terrain/generate.js';
import { createTank } from '../src/entities/tank.js';
import { settleTank } from '../src/terrain/settle.js';
import { applyKnockback, simulateKnockback } from '../src/physics/knockback.js';
import { createCamera, panCamera, zoomCamera, screenToWorld, playZoom, setCameraPads, updateCamera, visibleCenterY } from '../src/render/camera.js';
import { createGame } from '../src/game/game.js';
import { tanksPerSide } from '../src/game/teams.js';

const config = GAME_CONFIG;

describe('W1 island maps', () => {
  it('leaves water on both sides and below the island', () => {
    const { mask, waterY } = generateTerrain(createRng('island-1'), config);
    expect(waterY).toBe(config.water.levelY);
    expect(mask.isSolid(20, waterY + 10)).toBe(false);
    expect(mask.isSolid(config.world.width - 8, waterY + 10)).toBe(false);
    expect(mask.isSolid(config.terrain.playerSpawnX, waterY + 8)).toBe(false);
    expect(mask.surfaceY(config.terrain.playerSpawnX)).toBeLessThan(waterY - 40);
    expect(mask.surfaceY(config.terrain.aiSpawnX)).toBeLessThan(waterY - 40);
  });

  it('stamps a breakable girder bridge across the central gap', () => {
    const { mask } = generateTerrain(createRng('island-2'), config);
    const mid = Math.round(config.world.width / 2);
    let girders = 0;
    for (let y = 0; y < mask.height; y += 1) {
      if (mask.kindAt(mid, y) === 2) girders += 1;
    }
    expect(girders).toBeGreaterThan(4);
    const before = girders;
    mask.carveCircle(mid, mask.surfaceY(mid), 28);
    let after = 0;
    for (let y = 0; y < mask.height; y += 1) {
      if (mask.kindAt(mid, y) === 2) after += 1;
    }
    expect(after).toBeLessThan(before);
  });

  it('drowns a tank that settles into water', () => {
    const { mask, waterY } = generateTerrain(createRng('island-3'), config);
    const tank = createTank({
      id: 'player',
      side: 'player',
      x: 40,
      mask,
      config,
      angleDeg: 45,
    });
    tank.y = waterY + 4;
    const result = settleTank(tank, mask, config, waterY);
    expect(result.drowned).toBe(true);
    expect(tank.alive).toBe(false);
    expect(tank.hp).toBe(0);
  });
});

describe('W1 knockback and camera', () => {
  it('pushes a tank away from a nearby blast', () => {
    const { mask, waterY } = generateTerrain(createRng('island-4'), config);
    const tank = createTank({
      id: 'player',
      side: 'player',
      x: config.terrain.playerSpawnX,
      mask,
      config,
      angleDeg: 45,
    });
    const startX = tank.x;
    applyKnockback(
      [tank],
      { x: tank.x - 10, y: tank.y + 8 },
      config.weapon.standard,
      config,
    );
    expect(tank.vx).toBeGreaterThan(20);
    simulateKnockback([tank], mask, config, waterY);
    expect(tank.x).not.toBe(startX);
  });

  it('pans and zooms inside the world bounds', () => {
    const camera = createCamera(config);
    camera.x = 200;
    camera.y = 40;
    panCamera(camera, -80, 0, config);
    expect(camera.x).toBeGreaterThan(200);
    zoomCamera(camera, 9, { x: 100, y: 100 }, config);
    expect(camera.zoom).toBe(config.camera.maxZoom);
    expect(playZoom(config, { width: 844, height: 390 })).toBe(config.camera.phoneDefaultZoom);
    expect(playZoom(config, { width: 1280, height: 720 })).toBe(config.camera.defaultZoom);
    expect(config.camera.defaultZoom).toBeGreaterThan(1);
    const framed = createCamera(config);
    framed.zoom = 1;
    setCameraPads(framed, 48, 140);
    for (let i = 0; i < 40; i += 1) updateCamera(framed, 0.05, { x: 640, y: 400 }, config);
    const screenY = (400 - framed.y) * framed.zoom;
    expect(screenY).toBeGreaterThan(48);
    expect(screenY).toBeLessThan(config.view.height - 140);
    expect(screenY).toBeCloseTo(visibleCenterY(framed, config), 0);
    framed.y = 400;
    updateCamera(framed, 0.016, { x: 640, y: 400 }, config);
    const lifted = (400 - framed.y) * framed.zoom;
    expect(lifted).toBeLessThan(config.view.height - 140);
    const world = screenToWorld(0, 0, camera);
    expect(world.x).toBeCloseTo(camera.x, 6);
  });
});

describe('W1 teams from config', () => {
  it('defaults to one tank per side and can spawn N', () => {
    expect(tanksPerSide(config)).toBe(1);
    const game = createGame({ seed: 'teams-1', config });
    expect(game.units).toHaveLength(2);

    const many = cloneConfig({ match: { tanksPerSide: 3 } });
    const trio = createGame({ seed: 'teams-3', config: many });
    expect(trio.units.filter((t) => t.side === 'player')).toHaveLength(3);
    expect(trio.units.filter((t) => t.side === 'ai')).toHaveLength(3);
  });
});
