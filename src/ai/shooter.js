import { createWorldCollision } from '../physics/collision.js';
import { muzzlePosition, simulateTrajectory } from '../physics/trajectory.js';
import { explosionDamage } from '../game/damage.js';

/**
 * Grid-search candidate shots with the shared trajectory function, then add
 * difficulty noise. Unsafe (self-damaging) shots are discarded before noise
 * and again after noise so the AI never shells itself.
 */
export function chooseShot({
  shooter,
  tanks,
  mask,
  wind,
  config,
  rng,
  difficulty = config.ai.difficulty,
}) {
  const weapon = config.weapon.standard;
  const candidates = [];

  for (let angle = config.ai.angleMinDeg; angle <= config.ai.angleMaxDeg; angle += config.ai.angleStepDeg) {
    for (let power = config.ai.powerMin; power <= config.ai.powerMax; power += config.ai.powerStep) {
      const evald = evaluateShot({
        shooter,
        tanks,
        mask,
        wind,
        config,
        weapon,
        angleDeg: angle,
        power,
      });
      if (evald.selfDamage > config.ai.maxSelfDamage) continue;
      if (evald.hitsSelf) continue;
      candidates.push(evald);
    }
  }

  candidates.sort((a, b) => b.score - a.score);
  const best = candidates[0] ?? fallbackSafeShot(shooter, tanks, mask, wind, config, weapon);
  const noisy = applyNoise(best, difficulty, config, rng);
  const noisyEval = evaluateShot({
    shooter,
    tanks,
    mask,
    wind,
    config,
    weapon,
    angleDeg: noisy.angleDeg,
    power: noisy.power,
  });

  const chosen = noisyEval.selfDamage > config.ai.maxSelfDamage || noisyEval.hitsSelf
    ? best
    : noisyEval;

  return {
    angleDeg: chosen.angleDeg,
    power: chosen.power,
    score: chosen.score,
    predicted: chosen,
  };
}

export function evaluateShot({
  shooter,
  tanks,
  mask,
  wind,
  config,
  weapon,
  angleDeg,
  power,
}) {
  const origin = muzzlePosition(shooter, angleDeg, config);
  const collision = createWorldCollision({
    mask,
    tanks,
    ownerId: shooter.id,
    config,
    armed: { ready: false },
  });
  const sim = simulateTrajectory({
    origin,
    angleDeg,
    power,
    wind,
    config,
    collision,
    ignoreWind: false,
  });

  const impact = sim.hit ?? { type: 'timeout', x: sim.finalState.x, y: sim.finalState.y };
  const enemy = tanks.find((t) => t.id !== shooter.id);
  const selfDist = Math.hypot(shooter.x - impact.x, shooter.y - impact.y);
  const enemyDist = enemy ? Math.hypot(enemy.x - impact.x, enemy.y - impact.y) : Infinity;
  const selfDamage = explosionDamage(selfDist, weapon, config);
  const enemyDamage = enemy ? explosionDamage(enemyDist, weapon, config) : 0;
  const hitsSelf = impact.type === 'tank' && impact.tankId === shooter.id;
  const hitsEnemy = impact.type === 'tank' && enemy && impact.tankId === enemy.id;

  let score = enemyDamage * 4 - selfDamage * 20;
  if (hitsEnemy) score += 80;
  if (hitsSelf) score -= 500;
  if (selfDist < config.ai.selfSafeRadiusPx) score -= 60;
  if (impact.type === 'bounds' || impact.type === 'timeout') score -= 15;
  score -= enemyDist * 0.02;

  return {
    angleDeg,
    power,
    score,
    impact,
    selfDamage,
    enemyDamage,
    hitsSelf,
    hitsEnemy,
    selfDist,
    enemyDist,
  };
}

function applyNoise(shot, difficulty, config, rng) {
  const noise = config.ai.noise[difficulty] ?? config.ai.noise.normal;
  return {
    angleDeg: clamp(
      shot.angleDeg + rng.signed(noise.angleDeg),
      config.aim.minAngleDeg,
      config.aim.maxAngleDeg,
    ),
    power: clamp(
      shot.power + rng.signed(noise.powerPct),
      config.aim.minPower,
      config.aim.maxPower,
    ),
  };
}

function fallbackSafeShot(shooter, tanks, mask, wind, config, weapon) {
  // High lob toward the enemy side; still evaluated so we keep the safest option.
  const enemy = tanks.find((t) => t.id !== shooter.id);
  const toward = enemy && enemy.x < shooter.x ? 1 : -1;
  const angleDeg = toward > 0 ? 125 : 55;
  const power = 70;
  return evaluateShot({
    shooter, tanks, mask, wind, config, weapon, angleDeg, power,
  });
}

export function chooseMove(shooter, mask, config, rng, canMoveTo) {
  if (rng.next() > config.ai.moveChance) return 0;
  const dir = rng.next() < 0.5 ? -1 : 1;
  const budget = shooter.fuel * config.ai.moveFuelFraction;
  let x = shooter.x;
  let used = 0;
  while (used < budget) {
    const next = x + dir * 2;
    if (!canMoveTo(mask, x, next, config)) break;
    x = next;
    used += 2;
  }
  return x - shooter.x;
}

function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}
