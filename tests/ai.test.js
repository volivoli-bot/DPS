import { describe, expect, it } from 'vitest';
import { GAME_CONFIG } from '../src/config/gameConfig.js';
import { createRng } from '../src/core/rng.js';
import { generateTerrain } from '../src/terrain/generate.js';
import { createTank } from '../src/entities/tank.js';
import { chooseShot, evaluateShot } from '../src/ai/shooter.js';
import { createWorldCollision } from '../src/physics/collision.js';
import { muzzlePosition, simulateTrajectory } from '../src/physics/trajectory.js';

const config = GAME_CONFIG;

function duel(seed) {
  const rng = createRng(seed);
  const { mask } = generateTerrain(rng, config);
  const player = createTank({
    id: 'player',
    x: config.terrain.playerSpawnX,
    mask,
    config,
    angleDeg: config.aim.defaultPlayerAngleDeg,
  });
  const ai = createTank({
    id: 'ai',
    x: config.terrain.aiSpawnX,
    mask,
    config,
    angleDeg: config.aim.defaultAiAngleDeg,
  });
  return { rng, mask, player, ai, tanks: [player, ai] };
}

describe('AI shot picking', () => {
  it('never selects a shot that hits or blasts itself', () => {
    for (const seed of ['ai-a', 'ai-b', 'ai-c']) {
      const { rng, mask, ai, tanks } = duel(seed);
      for (let i = 0; i < 6; i += 1) {
        const shot = chooseShot({
          shooter: ai,
          tanks,
          mask,
          wind: 0,
          config,
          rng,
          difficulty: 'normal',
        });
        const evald = evaluateShot({
          shooter: ai,
          tanks,
          mask,
          wind: 0,
          config,
          weapon: config.weapon.standard,
          angleDeg: shot.angleDeg,
          power: shot.power,
        });
        expect(evald.hitsSelf).toBe(false);
        expect(evald.selfDamage).toBeLessThanOrEqual(config.ai.maxSelfDamage);

        const origin = muzzlePosition(ai, shot.angleDeg, config);
        const collision = createWorldCollision({
          mask,
          tanks,
          ownerId: 'ai',
          config,
          armed: { ready: false },
        });
        const sim = simulateTrajectory({
          origin,
          angleDeg: shot.angleDeg,
          power: shot.power,
          wind: 0,
          config,
          collision,
        });
        if (sim.hit?.type === 'tank') {
          expect(sim.hit.tankId).not.toBe('ai');
        }
      }
    }
  });

  it('rejects a point-blank shot into its own hull', () => {
    const { mask, ai, tanks } = duel('suicide');
    const evald = evaluateShot({
      shooter: ai,
      tanks,
      mask,
      wind: 0,
      config,
      weapon: config.weapon.standard,
      angleDeg: 90,
      power: 10,
    });
    expect(evald.hitsSelf || evald.selfDamage > 0).toBe(true);
  });
});
