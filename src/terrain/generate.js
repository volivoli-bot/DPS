import { KIND_DIRT, KIND_GIRDER, createTerrainMask } from './mask.js';

/**
 * Seeded island maps: land floats over water on both sides and below.
 * Templates stamp hills, a central gap + girder bridge, caves, overhangs,
 * and floating islets, then noise roughs up the silhouette.
 */
export function generateTerrain(rng, config) {
  const { width, height } = config.world;
  const t = config.terrain;
  const waterY = config.water.levelY;
  const mask = createTerrainMask(width, height);
  const heights = new Float32Array(width);
  heights.fill(height);

  const seeds = t.octaves.map((_, i) => rng.range(0, 1000) + i * 17.13);
  const left = t.waterMargin;
  const right = width - t.waterMargin;
  const gapHalf = t.bridgeGap / 2;
  const mid = width / 2;

  for (let x = 0; x < width; x += 1) {
    if (x < left || x > right) continue;
    if (Math.abs(x - mid) < gapHalf) continue;

    let y = t.baseHeight;
    for (let i = 0; i < t.octaves.length; i += 1) {
      const oct = t.octaves[i];
      y += (valueNoise(x / oct.wavelength, seeds[i]) * 2 - 1) * oct.amplitude;
    }

    const edge = Math.min(x - left, right - x);
    if (edge < 90) {
      const u = 1 - edge / 90;
      y += u * u * 70;
    }
    heights[x] = clamp(y, t.minSurfaceY, Math.min(t.maxSurfaceY, waterY - 80));
  }

  flattenPad(heights, t.playerSpawnX, t.spawnPadWidth, t.spawnPadBlend, height);
  flattenPad(heights, t.aiSpawnX, t.spawnPadWidth, t.spawnPadBlend, height);

  for (let x = 0; x < width; x += 1) {
    const surface = heights[x];
    if (surface >= height) continue;
    const bottom = Math.min(waterY - 18, surface + t.islandThickness + valueNoise(x / 80, seeds[0]) * 24);
    for (let y = Math.round(surface); y <= bottom; y += 1) {
      mask.setSolid(x, y, true, KIND_DIRT);
    }
  }

  stampOverhangs(mask, rng, config, heights);
  stampCaves(mask, rng, config, heights);
  stampIslets(mask, rng, config);
  stampBridge(mask, config, heights);

  for (let x = 0; x < width; x += 1) {
    heights[x] = mask.surfaceY(x);
  }

  return { mask, heights, waterY };
}

export function slopeDeg(mask, x, dx) {
  const y1 = mask.surfaceY(x);
  const y2 = mask.surfaceY(x + dx);
  // Use absolute run so a leftward sample on flat ground is 0°, not 180°.
  return (Math.atan2(y1 - y2, Math.abs(dx) || 1) * 180) / Math.PI;
}

export function canMoveTo(mask, fromX, toX, config) {
  if (toX < 16 || toX > config.world.width - 16) return false;
  const dir = Math.sign(toX - fromX) || 1;
  const sample = config.tank.slopeSampleDx * dir;
  const slope = Math.abs(slopeDeg(mask, toX, sample));
  if (slope > config.tank.maxSlopeDeg) return false;
  return true;
}

function stampOverhangs(mask, rng, config, heights) {
  const count = 3;
  for (let i = 0; i < count; i += 1) {
    const x = rng.range(config.terrain.waterMargin + 160, config.world.width - config.terrain.waterMargin - 160);
    if (heights[Math.round(x)] >= config.world.height) continue;
    const y = heights[Math.round(x)] + rng.range(18, 42);
    mask.fillEllipse(x, y, rng.range(36, 70), rng.range(16, 28), true, KIND_DIRT);
  }
}

function stampCaves(mask, rng, config, heights) {
  for (let i = 0; i < config.terrain.caveCount; i += 1) {
    const x = rng.range(config.terrain.waterMargin + 180, config.world.width - config.terrain.waterMargin - 180);
    const ix = Math.round(x);
    if (heights[ix] >= config.world.height) continue;
    if (Math.abs(x - config.terrain.playerSpawnX) < 90) continue;
    if (Math.abs(x - config.terrain.aiSpawnX) < 90) continue;
    const y = heights[ix] + rng.range(48, 90);
    mask.fillEllipse(x, y, rng.range(34, 62), rng.range(18, 32), false);
    if (rng.next() < 0.7) {
      const dir = rng.next() < 0.5 ? -1 : 1;
      mask.fillEllipse(x + dir * 40, y + rng.range(-8, 10), 28, 14, false);
    }
  }
}

function stampIslets(mask, rng, config) {
  const waterY = config.water.levelY;
  const spots = [
    rng.range(70, config.terrain.waterMargin - 30),
    rng.range(config.world.width - config.terrain.waterMargin + 30, config.world.width - 70),
  ];
  for (let i = 0; i < config.terrain.isletCount; i += 1) {
    const x = spots[i % spots.length] + rng.range(-20, 20);
    const y = rng.range(waterY - 150, waterY - 90);
    mask.fillEllipse(x, y, rng.range(48, 78), rng.range(16, 26), true, KIND_DIRT);
  }
}

function stampBridge(mask, config, heights) {
  const mid = config.world.width / 2;
  const half = config.terrain.bridgeGap / 2;
  const leftX = Math.round(mid - half - 8);
  const rightX = Math.round(mid + half + 8);
  const leftY = heights[leftX] < config.world.height ? heights[leftX] : config.terrain.baseHeight;
  const rightY = heights[rightX] < config.world.height ? heights[rightX] : config.terrain.baseHeight;
  const y = Math.round((leftY + rightY) / 2);
  const thick = config.terrain.girderThickness;
  mask.fillRect(mid - half - 18, y, mid + half + 18, y + thick, KIND_GIRDER);
  mask.fillRect(mid - half - 18, y + thick + 10, mid + half + 18, y + thick + 14, KIND_GIRDER);
  for (let x = mid - half; x <= mid + half; x += 28) {
    mask.fillRect(x, y, x + 4, y + thick + 14, KIND_GIRDER);
  }
}

function flattenPad(heights, cx, pad, blend, empty) {
  const width = heights.length;
  const x0 = clamp(Math.round(cx), 0, width - 1);
  if (heights[x0] >= empty) return;
  const target = heights[x0];
  const half = pad / 2;
  for (let x = 0; x < width; x += 1) {
    if (heights[x] >= empty) continue;
    const d = Math.abs(x - cx);
    if (d <= half) {
      heights[x] = target;
    } else if (d < half + blend) {
      const t = (d - half) / blend;
      const s = t * t * (3 - 2 * t);
      heights[x] = target * (1 - s) + heights[x] * s;
    }
  }
}

function valueNoise(x, seed) {
  const x0 = Math.floor(x);
  const x1 = x0 + 1;
  const t = x - x0;
  const s = t * t * (3 - 2 * t);
  return hash1(x0, seed) * (1 - s) + hash1(x1, seed) * s;
}

function hash1(x, seed) {
  const n = Math.sin(x * 127.1 + seed * 311.7) * 43758.5453;
  return n - Math.floor(n);
}

function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}
