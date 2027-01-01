/**
 * Seat a tank on the ground under its tracks.
 * Uses the first solid at or below the hull so caves, bridges, and islets
 * do not snap a tank to a ceiling above it.
 */
export function footprintSurfaceY(mask, x, config, fromY = 0) {
  const half = config.tank.width * 0.45;
  let highest = mask.height;
  const start = Math.max(0, fromY);
  for (let dx = -half; dx <= half; dx += 2) {
    highest = Math.min(highest, groundBelow(mask, x + dx, start));
  }
  return highest;
}

export function groundBelow(mask, x, fromY) {
  const ix = clamp(Math.round(x), 0, mask.width - 1);
  const start = clamp(Math.floor(fromY), 0, mask.height - 1);
  for (let y = start; y < mask.height; y += 1) {
    if (mask.isSolid(ix, y)) return y;
  }
  return mask.height;
}

export function restY(mask, x, config, fromY = 0) {
  return footprintSurfaceY(mask, x, config, fromY) - config.tank.groundOffset;
}

export function inWater(tank, config, waterY = config.water.levelY) {
  return tank.y + config.tank.groundOffset >= waterY || tank.y >= waterY;
}

export function settleTank(tank, mask, config, waterY = config.water.levelY) {
  if (!tank.alive) return { tank, fell: 0, offMap: false, drowned: false };

  const startY = tank.y;
  const x = tank.x;

  if (x < -config.tank.offMapMargin || x > config.world.width + config.tank.offMapMargin) {
    tank.alive = false;
    tank.hp = 0;
    return { tank, fell: 0, offMap: true, drowned: false };
  }

  if (inWater(tank, config, waterY)) {
    drown(tank);
    return { tank, fell: Math.max(0, tank.y - startY), offMap: true, drowned: true };
  }

  const surface = footprintSurfaceY(mask, x, config, tank.y + config.tank.groundOffset - 6);
  if (surface >= mask.height - 1 || surface >= waterY) {
    tank.y = Math.max(tank.y, waterY);
    drown(tank);
    return { tank, fell: Math.max(0, tank.y - startY), offMap: true, drowned: true };
  }

  tank.y = surface - config.tank.groundOffset;
  const fell = Math.max(0, tank.y - startY);
  if (inWater(tank, config, waterY)) {
    drown(tank);
    return { tank, fell, offMap: true, drowned: true };
  }
  return { tank, fell, offMap: false, drowned: false };
}

export function drown(tank) {
  tank.alive = false;
  tank.hp = 0;
  tank.vx = 0;
  tank.vy = 0;
}

export function fallDamage(fellPx, config) {
  const extra = fellPx - config.tank.fallDamageThresholdPx;
  if (extra <= 0) return 0;
  return extra * config.tank.fallDamagePerPx;
}

export function settleAllTanks(tanks, mask, config, waterY) {
  return tanks.map((tank) => settleTank(tank, mask, config, waterY));
}

function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}
