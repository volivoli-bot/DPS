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
  objects = [],
  planes = [],
}) {
  const weapon = config.weapon.standard;
  const candidates = [];
  const enemy = nearestEnemy(shooter, tanks);
  const aimLeft = enemy ? enemy.x < shooter.x : shooter.side === 'ai';
  const angleMin = aimLeft ? 95 : 8;
  const angleMax = aimLeft ? 175 : 85;

  for (let angle = angleMin; angle <= angleMax; angle += config.ai.angleStepDeg) {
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
        objects,
        planes,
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
    objects,
    planes,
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
  objects = [],
  planes = [],
}) {
  const origin = muzzlePosition(shooter, angleDeg, config);
  const collision = createWorldCollision({
    mask,
    tanks,
    ownerId: shooter.id,
    config,
    armed: { ready: false },
    objects,
    planes,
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
  const enemy = nearestEnemy(shooter, tanks, impact);
  const selfDist = Math.hypot(shooter.x - impact.x, shooter.y - impact.y);
  const enemyDist = enemy ? Math.hypot(enemy.x - impact.x, enemy.y - impact.y) : Infinity;
  const selfDamage = explosionDamage(selfDist, weapon, config);
  const enemyDamage = enemy ? explosionDamage(enemyDist, weapon, config) : 0;
  const hitsSelf = impact.type === 'tank' && impact.tankId === shooter.id;
  const hitsEnemy = impact.type === 'tank' && enemy && impact.tankId === enemy.id;
  const waterY = config.water?.levelY ?? config.world.height;
  const enemyNearWater = enemy && enemy.y + config.tank.groundOffset > waterY - 70;

  let score = enemyDamage * 4 - selfDamage * 20;
  if (hitsEnemy) score += 80;
  if (hitsSelf) score -= 500;
  if (selfDist < config.ai.selfSafeRadiusPx) score -= 60;
  if (impact.type === 'bounds' || impact.type === 'timeout') score -= 15;
  if (impact.type === 'water') score -= 8;
  if (enemyNearWater && enemyDist < weapon.craterRadius * config.knockback.radiusScale) score += 36;
  if (impact.type === 'plane') score += 28;
  if (impact.type === 'object' && (impact.kind === 'barrel' || impact.kind === 'mine') && enemyDist < 90) {
    score += 22;
  }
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
  const enemy = nearestEnemy(shooter, tanks);
  const toward = enemy && enemy.x < shooter.x ? 1 : -1;
  const angleDeg = toward > 0 ? 125 : 55;
  const power = 70;
  return evaluateShot({
    shooter, tanks, mask, wind, config, weapon, angleDeg, power, objects: [], planes: [],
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

function nearestEnemy(shooter, tanks, around = shooter) {
  let best = null;
  let bestDist = Infinity;
  for (const tank of tanks) {
    if (!tank.alive || tank.side === shooter.side || tank.id === shooter.id) continue;
    const dist = Math.hypot(tank.x - around.x, tank.y - around.y);
    if (dist < bestDist) {
      best = tank;
      bestDist = dist;
    }
  }
  return best;
}

function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}
