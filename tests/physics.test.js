import { describe, expect, it } from 'vitest';
import { GAME_CONFIG, cloneConfig } from '../src/config/gameConfig.js';
import { createTerrainMask } from '../src/terrain/mask.js';
import { createWorldCollision } from '../src/physics/collision.js';
import {
  advanceWithSubsteps,
  hintPath,
  launchVelocity,
  pathsEqual,
  simulateTrajectory,
  stepProjectile,
} from '../src/physics/trajectory.js';
import { spawnProjectile, stepLiveProjectile } from '../src/entities/projectile.js';
import { createTank } from '../src/entities/tank.js';

const config = GAME_CONFIG;

function flatMask() {
  const mask = createTerrainMask(config.world.width, config.world.height);
  const heights = new Float32Array(config.world.width).fill(500);
  mask.fillFromHeights(heights);
  return mask;
}

describe('shared trajectory', () => {
  it('maps power to speed inside the configured range', () => {
    const slow = launchVelocity(45, config.aim.minPower, config);
    const fast = launchVelocity(45, config.aim.maxPower, config);
    expect(Math.hypot(slow.vx, slow.vy)).toBeCloseTo(config.power.minSpeed, 6);
    expect(Math.hypot(fast.vx, fast.vy)).toBeCloseTo(config.power.maxSpeed, 6);
  });

  it('replays identical points for identical inputs', () => {
    const origin = { x: 200, y: 400 };
    const a = simulateTrajectory({ origin, angleDeg: 50, power: 70, wind: 0, config });
    const b = simulateTrajectory({ origin, angleDeg: 50, power: 70, wind: 0, config });
    expect(pathsEqual(a.points, b.points)).toBe(true);
  });

  it('hint path is an exact prefix of the full simulated arc', () => {
    const origin = { x: 200, y: 400 };
    const sim = simulateTrajectory({ origin, angleDeg: 55, power: 64, wind: 0, config });
    const hint = hintPath(sim, config);
    expect(hint.length).toBeGreaterThan(1);
    expect(hint.length).toBeLessThan(sim.points.length);
    expect(pathsEqual(hint, sim.points.slice(0, hint.length))).toBe(true);
  });

  it('live shell steps match simulateTrajectory with the same collision', () => {
    const mask = flatMask();
    const tank = createTank({
      id: 'player',
      x: 180,
      mask,
      config,
      angleDeg: 48,
    });
    tank.power = 66;
    const dummy = createTank({
      id: 'ai',
      x: 1100,
      mask,
      config,
      angleDeg: 130,
    });
    const shell = spawnProjectile(tank, config);
    const livePoints = [{ x: shell.x, y: shell.y }];
    const collision = createWorldCollision({
      mask,
      tanks: [tank, dummy],
      ownerId: 'player',
      config,
      armed: shell.armed,
    });
    for (let i = 0; i < 2000 && shell.alive; i += 1) {
      stepLiveProjectile(shell, config.loop.fixedDt, 0, collision, config);
      livePoints.push({ x: shell.x, y: shell.y });
    }

    const simCollision = createWorldCollision({
      mask,
      tanks: [tank, dummy],
      ownerId: 'player',
      config,
      armed: { ready: false },
    });
    const origin = { x: livePoints[0].x, y: livePoints[0].y };
    const sim = simulateTrajectory({
      origin,
      angleDeg: tank.angleDeg,
      power: tank.power,
      wind: 0,
      config,
      collision: simCollision,
    });
    expect(pathsEqual(livePoints, sim.points, 1e-6)).toBe(true);
  });
});

describe('substep collision', () => {
  it('hits a thin wall even when a coarse step would skip it', () => {
    const mask = createTerrainMask(400, 300);
    for (let y = 0; y < 300; y += 1) {
      mask.setSolid(200, y, true);
      mask.setSolid(201, y, true);
    }

    const env = { gravity: 0, windAccel: 0 };
    const start = { x: 190, y: 40, vx: 2400, vy: 0, age: 0 };
    const coarseDt = 1 / 30;
    const coarseNext = stepProjectile(start, coarseDt, env);
    expect(coarseNext.x).toBeGreaterThan(202);

    const hitTest = (prev, next) => {
      const x0 = Math.floor(Math.min(prev.x, next.x));
      const x1 = Math.ceil(Math.max(prev.x, next.x));
      for (let x = x0; x <= x1; x += 1) {
        if (mask.isSolidAt(x, next.y)) return { type: 'terrain', x, y: next.y };
      }
      return null;
    };

    const result = advanceWithSubsteps(
      start,
      coarseDt,
      env,
      hitTest,
      config.physics.maxSubstepPx,
    );
    expect(result.hit).not.toBeNull();
    expect(result.hit.x).toBeGreaterThanOrEqual(200);
    expect(result.hit.x).toBeLessThanOrEqual(202);
  });

  it('simulateTrajectory reports a terrain hit on a ridge', () => {
    const mask = flatMask();
    const collision = createWorldCollision({
      mask,
      tanks: [],
      ownerId: 'player',
      config,
      armed: { ready: true },
    });
    const sim = simulateTrajectory({
      origin: { x: 200, y: 420 },
      angleDeg: 40,
      power: 55,
      wind: 0,
      config,
      collision,
    });
    expect(sim.hit).not.toBeNull();
    expect(sim.hit.type).toBe('terrain');
  });
});

describe('wind hook', () => {
  it('changes the path when wind is enabled and non-zero', () => {
    const windy = cloneConfig({ wind: { enabled: true, max: 8, accelPerUnit: 30 } });
    const origin = { x: 200, y: 300 };
    const calm = simulateTrajectory({ origin, angleDeg: 50, power: 70, wind: 0, config: windy });
    const blown = simulateTrajectory({ origin, angleDeg: 50, power: 70, wind: 8, config: windy });
    expect(pathsEqual(calm.points, blown.points)).toBe(false);
  });
});
