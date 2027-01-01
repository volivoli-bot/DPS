import { circleHitsMask } from './collision.js';
import { fallDamage, inWater, settleTank } from '../terrain/settle.js';
import { applyFallDamage } from '../game/damage.js';

/**
 * Explosion knockback. Tanks gain velocity away from the blast, then slide
 * and fall until they rest, drown, or the timeout expires.
 */
export function applyKnockback(tanks, impact, weapon, config) {
  const radius = weapon.craterRadius * config.knockback.radiusScale;
  for (const tank of tanks) {
    if (!tank.alive) continue;
    const dx = tank.x - impact.x;
    const dy = tank.y - impact.y;
    const dist = Math.hypot(dx, dy) || 0.001;
    if (dist >= radius) continue;
    const falloff = 1 - dist / radius;
    const impulse = config.knockback.impulse * falloff;
    tank.vx = (tank.vx ?? 0) + (dx / dist) * impulse;
    tank.vy = (tank.vy ?? 0) + (dy / dist) * impulse - config.knockback.upwardBias * falloff;
    tank.airborne = true;
  }
}

export function stepTankBody(tank, dt, mask, config, waterY) {
  if (!tank.alive) return { drowned: false, fell: 0, landed: false };
  tank.vx = tank.vx ?? 0;
  tank.vy = tank.vy ?? 0;

  tank.vy += config.knockback.gravity * dt;
  tank.vx *= config.knockback.airDrag;
  tank.x += tank.vx * dt;
  tank.y += tank.vy * dt;

  if (inWater(tank, config, waterY) || tank.x < -config.tank.offMapMargin
    || tank.x > config.world.width + config.tank.offMapMargin) {
    tank.alive = false;
    tank.hp = 0;
    tank.vx = 0;
    tank.vy = 0;
    return { drowned: true, fell: 0, landed: false };
  }

  const radius = config.tank.hitRadius * 0.72;
  if (circleHitsMask(mask, tank.x, tank.y + 4, radius)) {
    const impactSpeed = Math.hypot(tank.vx, tank.vy);
    const beforeY = tank.y;
    const settled = settleTank(tank, mask, config, waterY);
    tank.vx *= config.knockback.groundFriction;
    tank.vy = 0;
    const speed = Math.hypot(tank.vx, tank.vy);
    if (speed < config.knockback.restSpeed) {
      tank.vx = 0;
      tank.vy = 0;
      tank.airborne = false;
    }
    return {
      drowned: settled.drowned,
      fell: Math.max(settled.fell, Math.max(0, tank.y - beforeY)),
      landed: true,
      impactSpeed,
    };
  }

  tank.airborne = true;
  return { drowned: false, fell: 0, landed: false };
}

export function simulateKnockback(tanks, mask, config, waterY) {
  const dt = config.knockback.stepDt;
  const steps = Math.ceil(config.knockback.maxSeconds / dt);
  const events = [];

  for (let i = 0; i < steps; i += 1) {
    let moving = false;
    for (const tank of tanks) {
      if (!tank.alive) continue;
      const speed = Math.hypot(tank.vx ?? 0, tank.vy ?? 0);
      if (!tank.airborne && speed < config.knockback.restSpeed) continue;
      moving = true;
      const result = stepTankBody(tank, dt, mask, config, waterY);
      if (result.drowned) {
        events.push({ id: tank.id, drowned: true, damage: 0 });
      } else if (result.landed && result.fell > 0) {
        const dmg = applyFallDamage(tank, result.fell, config, fallDamage);
        if (dmg > 0) events.push({ id: tank.id, drowned: false, damage: dmg });
      }
    }
    if (!moving) break;
  }

  for (const tank of tanks) {
    if (!tank.alive) continue;
    const settled = settleTank(tank, mask, config, waterY);
    tank.vx = 0;
    tank.vy = 0;
    tank.airborne = false;
    if (settled.drowned) events.push({ id: tank.id, drowned: true, damage: 0 });
    else if (settled.fell > 0) {
      const dmg = applyFallDamage(tank, settled.fell, config, fallDamage);
      if (dmg > 0) events.push({ id: tank.id, drowned: false, damage: dmg });
    }
  }

  return events;
}
