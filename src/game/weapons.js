/**
 * Worms-style weapon helpers: ammo, grenade bounce, cluster split, and drops.
 */

export const WEAPON_IDS = ['bazooka', 'grenade', 'cluster', 'airstrike', 'dynamite', 'teleport'];

export function createAmmo(config) {
  return { ...config.weapons.startAmmo };
}

export function weaponSpec(id, config) {
  return config.weapons.list[id] ?? config.weapons.list.bazooka;
}

export function ammoLabel(count) {
  return Number.isFinite(count) ? String(count) : '∞';
}

export function canFire(ammo, id) {
  const left = ammo?.[id];
  return left === Infinity || left > 0;
}

export function spendAmmo(ammo, id) {
  if (!ammo || ammo[id] === Infinity) return ammo;
  return { ...ammo, [id]: Math.max(0, (ammo[id] ?? 0) - 1) };
}

export function addAmmo(ammo, id, amount = 1) {
  if (!ammo || ammo[id] === Infinity) return ammo;
  return { ...ammo, [id]: (ammo[id] ?? 0) + amount };
}

export function crateWeaponId(rng) {
  const pool = WEAPON_IDS.filter((id) => id !== 'bazooka');
  return rng.pick(pool);
}

export function needsTarget(id) {
  return id === 'airstrike' || id === 'teleport';
}

export function clampFuse(value, config) {
  return Math.max(config.weapons.fuseMin, Math.min(config.weapons.fuseMax, Math.round(value)));
}

export function bounceVelocity(vx, vy, nx, ny, restitution, friction) {
  const dot = vx * nx + vy * ny;
  let rx = vx - 2 * dot * nx;
  let ry = vy - 2 * dot * ny;
  rx *= friction;
  ry *= restitution;
  return { vx: rx, vy: ry };
}

export function terrainNormal(mask, x, y) {
  const left = mask.isSolidAt(x - 3, y) ? 1 : 0;
  const right = mask.isSolidAt(x + 3, y) ? 1 : 0;
  const up = mask.isSolidAt(x, y - 3) ? 1 : 0;
  const down = mask.isSolidAt(x, y + 3) ? 1 : 0;
  let nx = left - right;
  let ny = up - down;
  const len = Math.hypot(nx, ny) || 1;
  if (nx === 0 && ny === 0) ny = -1;
  return { nx: nx / len, ny: ny / len };
}

export function splitCluster(x, y, config, rng) {
  const kids = [];
  const n = config.weapons.clusterCount;
  for (let i = 0; i < n; i += 1) {
    const angle = -Math.PI * 0.15 - (Math.PI * 0.7 * i) / Math.max(1, n - 1);
    const speed = config.weapons.clusterSpread * (0.7 + rng.next() * 0.5);
    kids.push({
      x,
      y: y - 4,
      vx: Math.cos(angle) * speed * (i % 2 === 0 ? 1 : -1),
      vy: Math.sin(angle) * speed - 40,
      age: 0,
      alive: true,
      weaponId: 'clusterling',
      path: [{ x, y }],
      armed: { ready: true },
    });
  }
  return kids;
}

export function airstrikeBombs(targetX, config) {
  const bombs = [];
  const n = config.weapons.airstrikeCount;
  const half = ((n - 1) * config.weapons.airstrikeSpacing) / 2;
  for (let i = 0; i < n; i += 1) {
    const x = targetX - half + i * config.weapons.airstrikeSpacing;
    bombs.push({
      x,
      y: config.weapons.airstrikeHeight,
      vx: 0,
      vy: 80,
      age: 0,
      alive: true,
      weaponId: 'airstrike',
      path: [{ x, y: config.weapons.airstrikeHeight }],
      armed: { ready: true },
    });
  }
  return bombs;
}
