/**
 * Map objects for the Worms pass: barrels, mines, crates, and breakable scenery.
 * Placement is seeded. Blasts and shells destroy them; mines also arm and tick.
 */

const SCENERY_KINDS = ['tree', 'rock', 'sign', 'car'];
const CRATE_KINDS = ['weapon', 'health', 'coin'];

export function spawnMapObjects(rng, mask, config, waterY, tanks = []) {
  const objects = [];
  const avoid = tanks.map((tank) => tank.x);
  const spots = landSpots(rng, mask, config, waterY, avoid, totalSpawns(config));
  let i = 0;

  for (let n = 0; n < config.objects.barrelCount && i < spots.length; n += 1, i += 1) {
    objects.push(makeObject('barrel', spots[i], config.objects.barrelRadius, objects.length));
  }
  for (let n = 0; n < config.objects.mineCount && i < spots.length; n += 1, i += 1) {
    const mine = makeObject('mine', spots[i], config.objects.mineRadius, objects.length);
    mine.age = 0;
    mine.armed = false;
    mine.fuse = 0;
    mine.ticking = false;
    mine.blown = false;
    objects.push(mine);
  }
  for (let n = 0; n < config.objects.sceneryCount && i < spots.length; n += 1, i += 1) {
    const kind = SCENERY_KINDS[n % SCENERY_KINDS.length];
    objects.push(makeObject(kind, spots[i], config.objects.sceneryRadius, objects.length));
  }
  return objects;
}

export function dropCrate(rng, mask, config, waterY, objects) {
  const x = rng.range(config.terrain.waterMargin + 50, config.world.width - config.terrain.waterMargin - 50);
  const kind = rng.pick(CRATE_KINDS);
  const weaponId = kind === 'weapon' ? rng.pick(['grenade', 'cluster', 'airstrike', 'dynamite', 'teleport']) : null;
  const crate = {
    id: `crate-${objects.length}-${Math.round(x)}`,
    kind: 'crate',
    crateKind: kind,
    weaponId,
    x,
    y: 36,
    vx: 0,
    vy: config.objects.crateFallSpeed,
    radius: config.objects.crateRadius,
    alive: true,
    falling: true,
    chute: true,
  };
  objects.push(crate);
  return crate;
}

export function stepObjects(objects, dt, { mask, tanks, wind, config, waterY }) {
  const events = [];
  for (const obj of objects) {
    if (!obj.alive) continue;
    if (obj.kind === 'mine') stepMine(obj, dt, tanks, config, events);
    if (obj.kind === 'crate' && obj.falling) stepCrate(obj, dt, mask, wind, config, waterY, events);
    if (obj.kind !== 'crate' || !obj.falling) settleObject(obj, mask, waterY, events);
  }
  collectCrates(objects, tanks, config, events);
  return events;
}

export function objectsInBlast(objects, impact, radius) {
  return objects.filter((obj) => {
    if (!obj.alive) return false;
    return Math.hypot(obj.x - impact.x, obj.y - impact.y) <= radius + obj.radius;
  });
}

export function destroyObject(obj) {
  obj.alive = false;
  obj.falling = false;
}

export function applyCratePickup(crate, tank, wallet, config) {
  if (crate.crateKind === 'health') {
    const before = tank.hp;
    tank.hp = Math.min(tank.maxHp, tank.hp + config.objects.healthHeal);
    return { kind: 'health', amount: tank.hp - before, wallet };
  }
  if (crate.crateKind === 'coin') {
    const next = { ...wallet, coins: wallet.coins + config.objects.coinCrateAmount };
    return { kind: 'coin', amount: config.objects.coinCrateAmount, wallet: next };
  }
  return { kind: 'weapon', amount: 1, wallet, weapon: crate.weaponId ?? 'grenade' };
}

export function hitRadius(obj) {
  if (obj.kind === 'crate' && obj.chute) return obj.radius + 10;
  if (obj.kind === 'tree') return obj.radius + 6;
  if (obj.kind === 'car') return obj.radius + 8;
  return obj.radius;
}

function stepMine(mine, dt, tanks, config, events) {
  if (mine.blown) return;
  mine.age += dt;
  if (!mine.armed && mine.age >= config.objects.mineArmSeconds) {
    mine.armed = true;
    events.push({ type: 'mineArmed', id: mine.id });
  }
  if (!mine.armed) return;
  const near = tanks.some((tank) => tank.alive
    && Math.hypot(tank.x - mine.x, tank.y - mine.y) <= config.objects.mineProximityPx);
  if (near && !mine.ticking) {
    mine.ticking = true;
    mine.fuse = config.objects.mineTickSeconds;
    events.push({ type: 'mineTick', id: mine.id, x: mine.x, y: mine.y });
  }
  if (!mine.ticking) return;
  mine.fuse -= dt;
  if (mine.fuse <= 0) {
    mine.blown = true;
    mine.ticking = false;
    events.push({ type: 'mineBlow', id: mine.id, x: mine.x, y: mine.y });
  }
}

function stepCrate(crate, dt, mask, wind, config, waterY, events) {
  crate.vy = config.objects.crateFallSpeed;
  crate.vx = (wind ?? 0) * config.wind.accelPerUnit * config.objects.crateWindScale;
  crate.x += crate.vx * dt;
  crate.y += crate.vy * dt;
  if (crate.y >= waterY) {
    crate.alive = false;
    events.push({ type: 'crateLost', id: crate.id, x: crate.x, y: waterY });
    return;
  }
  if (mask.isSolidAt(crate.x, crate.y + crate.radius)) {
    crate.falling = false;
    crate.chute = false;
    crate.y = mask.surfaceY(crate.x) - crate.radius;
    events.push({ type: 'crateLand', id: crate.id });
  }
}

function settleObject(obj, mask, waterY, events) {
  if (obj.y + obj.radius >= waterY) {
    obj.alive = false;
    events.push({ type: 'objectLost', id: obj.id });
    return;
  }
  const ground = mask.surfaceY(obj.x);
  if (ground >= mask.height) {
    obj.y += 80 * 0.016;
    return;
  }
  const rest = ground - obj.radius;
  if (obj.y < rest - 1) obj.y = Math.min(rest, obj.y + 90 * 0.016);
  else obj.y = rest;
}

function collectCrates(objects, tanks, config, events) {
  for (const crate of objects) {
    if (!crate.alive || crate.kind !== 'crate') continue;
    const taker = tanks.find((tank) => tank.alive
      && Math.hypot(tank.x - crate.x, tank.y - crate.y) <= crate.radius + config.tank.hitRadius);
    if (!taker) continue;
    crate.alive = false;
    events.push({ type: 'cratePickup', id: crate.id, tankId: taker.id, crate });
  }
}

function makeObject(kind, spot, radius, index) {
  return {
    id: `${kind}-${index}`,
    kind,
    x: spot.x,
    y: spot.y - radius,
    radius,
    alive: true,
    falling: false,
  };
}

function totalSpawns(config) {
  return config.objects.barrelCount + config.objects.mineCount + config.objects.sceneryCount;
}

function landSpots(rng, mask, config, waterY, avoid, count) {
  const spots = [];
  let tries = 0;
  while (spots.length < count && tries < 700) {
    tries += 1;
    const x = rng.range(
      config.terrain.waterMargin + 36,
      config.world.width - config.terrain.waterMargin - 36,
    );
    const y = mask.surfaceY(x);
    if (y >= waterY - 28 || y >= config.world.height - 4) continue;
    if (avoid.some((ax) => Math.abs(ax - x) < config.objects.spawnClearPx)) continue;
    if (spots.some((spot) => Math.abs(spot.x - x) < config.objects.minSpacingPx)) continue;
    spots.push({ x, y });
  }
  return spots;
}
