/**
 * Swept collision against terrain mask + tank circles.
 * Samples the segment densely; callers still substep so each segment is short.
 */

export function createWorldCollision({
  mask,
  tanks,
  ownerId,
  config,
  armed,
  objects = [],
  planes = [],
}) {
  return {
    hitTest(prev, next) {
      if (next.y >= (config.water?.levelY ?? config.world.height)) {
        return { type: 'water', x: next.x, y: next.y };
      }
      if (next.y > config.world.height + config.tank.offMapMargin) {
        return { type: 'bounds', x: next.x, y: next.y };
      }
      if (next.x < -config.tank.offMapMargin || next.x > config.world.width + config.tank.offMapMargin) {
        return { type: 'bounds', x: next.x, y: next.y };
      }

      const terrainHit = sweepTerrain(mask, prev, next);
      if (terrainHit) return terrainHit;

      if (!armed.ready) {
        const owner = tanks.find((t) => t.id === ownerId);
        if (owner) {
          const dist = Math.hypot(next.x - owner.x, next.y - owner.y);
          if (dist >= config.physics.muzzleClearancePx) armed.ready = true;
        } else {
          armed.ready = true;
        }
      }

      if (armed.ready) {
        for (const tank of tanks) {
          if (!tank.alive) continue;
          if (segmentHitsCircle(prev, next, tank.x, tank.y, config.tank.hitRadius)) {
            return { type: 'tank', tankId: tank.id, x: next.x, y: next.y };
          }
        }
        for (const obj of objects) {
          if (!obj.alive) continue;
          const radius = objectHitRadius(obj);
          if (segmentHitsCircle(prev, next, obj.x, obj.y, radius)) {
            return { type: 'object', objectId: obj.id, kind: obj.kind, x: next.x, y: next.y };
          }
        }
        for (const plane of planes) {
          if (!plane.alive) continue;
          if (segmentHitsCircle(prev, next, plane.x, plane.y, plane.radius ?? config.waves.hitRadius)) {
            return { type: 'plane', planeId: plane.id, x: next.x, y: next.y };
          }
        }
      }
      return null;
    },
  };
}

function objectHitRadius(obj) {
  if (obj.kind === 'crate' && obj.chute) return obj.radius + 10;
  if (obj.kind === 'tree') return obj.radius + 6;
  if (obj.kind === 'car') return obj.radius + 8;
  return obj.radius;
}

export function sweepTerrain(mask, prev, next) {
  const dx = next.x - prev.x;
  const dy = next.y - prev.y;
  const dist = Math.hypot(dx, dy);
  const samples = Math.max(1, Math.ceil(dist));
  for (let i = 1; i <= samples; i += 1) {
    const t = i / samples;
    const x = prev.x + dx * t;
    const y = prev.y + dy * t;
    if (mask.isSolidAt(x, y)) {
      return { type: 'terrain', x, y };
    }
  }
  return null;
}

export function segmentHitsCircle(prev, next, cx, cy, radius) {
  const dx = next.x - prev.x;
  const dy = next.y - prev.y;
  const fx = prev.x - cx;
  const fy = prev.y - cy;
  const a = dx * dx + dy * dy;
  const b = 2 * (fx * dx + fy * dy);
  const c = fx * fx + fy * fy - radius * radius;
  if (c <= 0) return true;
  if (a === 0) return false;
  const disc = b * b - 4 * a * c;
  if (disc < 0) return false;
  const sqrt = Math.sqrt(disc);
  const t1 = (-b - sqrt) / (2 * a);
  const t2 = (-b + sqrt) / (2 * a);
  return (t1 >= 0 && t1 <= 1) || (t2 >= 0 && t2 <= 1);
}

export function circleHitsMask(mask, x, y, radius) {
  const r = Math.ceil(radius);
  const x0 = Math.floor(x);
  const y0 = Math.floor(y);
  for (let py = y0 - r; py <= y0 + r; py += 1) {
    for (let px = x0 - r; px <= x0 + r; px += 1) {
      if ((px - x) * (px - x) + (py - y) * (py - y) <= radius * radius) {
        if (mask.isSolid(px, py)) return true;
      }
    }
  }
  return false;
}
