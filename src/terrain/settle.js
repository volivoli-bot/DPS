/**
 * Seat a tank on the highest ground under its tracks.
 * A crater narrower than the hull leaves the tank on the rims; a wider hole
 * drops the tank to the crater floor. Never leaves a tank hovering.
 */
export function footprintSurfaceY(mask, x, config) {
  const half = config.tank.width * 0.45;
  let highest = mask.height;
  for (let dx = -half; dx <= half; dx += 2) {
    highest = Math.min(highest, mask.surfaceY(x + dx));
  }
  return highest;
}

export function restY(mask, x, config) {
  return footprintSurfaceY(mask, x, config) - config.tank.groundOffset;
}

export function settleTank(tank, mask, config) {
  if (!tank.alive) return { tank, fell: 0, offMap: false };

  const startY = tank.y;
  const x = tank.x;

  if (x < -config.tank.offMapMargin || x > config.world.width + config.tank.offMapMargin) {
    tank.alive = false;
    tank.hp = 0;
    return { tank, fell: 0, offMap: true };
  }

  const surface = footprintSurfaceY(mask, x, config);
  if (surface >= config.world.height - 1) {
    tank.y = config.world.height + config.tank.offMapMargin;
    tank.alive = false;
    tank.hp = 0;
    return { tank, fell: Math.max(0, tank.y - startY), offMap: true };
  }

  tank.y = surface - config.tank.groundOffset;
  const fell = Math.max(0, tank.y - startY);
  return { tank, fell, offMap: false };
}

export function fallDamage(fellPx, config) {
  const extra = fellPx - config.tank.fallDamageThresholdPx;
  if (extra <= 0) return 0;
  return extra * config.tank.fallDamagePerPx;
}

export function settleAllTanks(tanks, mask, config) {
  return tanks.map((tank) => settleTank(tank, mask, config));
}
