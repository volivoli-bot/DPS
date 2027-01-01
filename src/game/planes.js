import { coinsFromPlaneKill } from './economy.js';

/**
 * Plane waves. A formation crosses the sky; shells can shoot them for coins.
 * Bombers drop a bomb where they die, and one bomber may carpet-bomb a strip.
 */

export function spawnWave(rng, config) {
  const count = rng.int(config.waves.minPlanes, config.waves.maxPlanes);
  const dir = rng.next() < 0.5 ? 1 : -1;
  const planes = [];
  let bomberIndex = -1;
  for (let i = 0; i < count; i += 1) {
    const bomber = rng.next() < config.waves.bomberChance || (i === count - 1 && bomberIndex < 0 && rng.next() < 0.5);
    if (bomber && bomberIndex < 0) bomberIndex = i;
    const speed = rng.range(config.waves.speedMin, config.waves.speedMax);
    planes.push({
      id: `plane-${i}`,
      kind: bomber ? 'bomber' : 'small',
      x: dir > 0 ? -40 - i * 70 : config.world.width + 40 + i * 70,
      y: rng.range(config.waves.altitudeMin, config.waves.altitudeMax),
      vx: dir * speed,
      vy: 0,
      alive: true,
      radius: config.waves.hitRadius,
      carpet: false,
    });
  }
  if (bomberIndex >= 0) {
    planes[bomberIndex].kind = 'bomber';
    planes[bomberIndex].carpet = true;
    planes[bomberIndex].carpetIn = config.waves.carpetDelaySeconds;
    planes[bomberIndex].carpetX = rng.range(
      config.terrain.waterMargin + 80,
      config.world.width - config.terrain.waterMargin - 80,
    );
  }
  return { planes, bombs: [], dir };
}

export function stepPlanes(wave, dt, config) {
  const events = [];
  if (!wave) return events;
  for (const plane of wave.planes) {
    if (!plane.alive) continue;
    plane.x += plane.vx * dt;
    if (plane.x < -80 || plane.x > config.world.width + 80) {
      plane.alive = false;
      events.push({ type: 'planeExit', id: plane.id });
      continue;
    }
    if (plane.carpet && plane.carpetIn != null) {
      plane.carpetIn -= dt;
      if (plane.carpetIn <= 0) {
        plane.carpet = false;
        events.push({
          type: 'carpet',
          x: plane.carpetX,
          y: plane.y,
          dir: Math.sign(plane.vx) || 1,
        });
      }
    }
  }
  for (const bomb of wave.bombs) {
    if (!bomb.alive) continue;
    bomb.vy += config.waves.bombGravity * dt;
    bomb.x += bomb.vx * dt;
    bomb.y += bomb.vy * dt;
  }
  return events;
}

export function killPlane(plane, wave, config) {
  if (!plane?.alive) return null;
  plane.alive = false;
  const coins = coinsFromPlaneKill(plane.kind, config);
  const bomb = plane.kind === 'bomber'
    ? dropBomb(wave, plane.x, plane.y, 0, config)
    : null;
  return { coins, bomb, kind: plane.kind };
}

export function dropBomb(wave, x, y, vx, config) {
  const bomb = {
    id: `bomb-${wave.bombs.length}`,
    x,
    y,
    vx: vx * 0.2,
    vy: 40,
    alive: true,
    radius: 7,
  };
  wave.bombs.push(bomb);
  return bomb;
}

export function carpetStrip(wave, event, config) {
  const bombs = [];
  const half = ((config.waves.carpetBombCount - 1) * config.waves.carpetBombSpacing) / 2;
  for (let i = 0; i < config.waves.carpetBombCount; i += 1) {
    const x = event.x - half + i * config.waves.carpetBombSpacing;
    bombs.push(dropBomb(wave, x, event.y + 8, event.dir * 30, config));
  }
  return bombs;
}

export function bombHits(bomb, mask, tanks, waterY) {
  if (bomb.y >= waterY) return { type: 'water', x: bomb.x, y: bomb.y };
  if (mask.isSolidAt(bomb.x, bomb.y)) return { type: 'terrain', x: bomb.x, y: bomb.y };
  for (const tank of tanks) {
    if (!tank.alive) continue;
    if (Math.hypot(tank.x - bomb.x, tank.y - bomb.y) <= tankRadius(tank) + bomb.radius) {
      return { type: 'tank', tankId: tank.id, x: bomb.x, y: bomb.y };
    }
  }
  return null;
}

export function waveClear(wave) {
  if (!wave) return true;
  return wave.planes.every((plane) => !plane.alive) && wave.bombs.every((bomb) => !bomb.alive);
}

function tankRadius(tank) {
  return tank.hitRadius ?? 18;
}
