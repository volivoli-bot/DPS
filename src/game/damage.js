/**
 * Distance-falloff explosion damage. Pure and deterministic.
 */
export function explosionDamage(distance, weapon, config) {
  const radius = weapon.craterRadius;
  if (distance >= radius) return 0;
  const t = 1 - distance / radius;
  const shaped = t ** (weapon.falloffExponent ?? 1);
  let dmg = weapon.maxDamage * shaped;
  if (distance <= config.tank.hitRadius) {
    dmg += weapon.directHitBonusDamage ?? 0;
  }
  return dmg;
}

export function applyExplosionDamage(tanks, impact, weapon, config) {
  const results = [];
  for (const tank of tanks) {
    if (!tank.alive) {
      results.push({ id: tank.id, damage: 0, hp: tank.hp });
      continue;
    }
    const dist = Math.hypot(tank.x - impact.x, tank.y - impact.y);
    const damage = explosionDamage(dist, weapon, config);
    if (damage > 0) {
      tank.hp = Math.max(0, tank.hp - damage);
      if (tank.hp <= 0) tank.alive = false;
    }
    results.push({ id: tank.id, damage, hp: tank.hp, dist });
  }
  return results;
}

export function applyFallDamage(tank, fellPx, config, damageFn) {
  const dmg = damageFn(fellPx, config);
  if (dmg > 0 && tank.alive) {
    tank.hp = Math.max(0, tank.hp - dmg);
    if (tank.hp <= 0) tank.alive = false;
  }
  return dmg;
}
