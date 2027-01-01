import { createTerrainMask } from './mask.js';

/**
 * Layered value-noise heightmap. Seeded so `?seed=` is shareable.
 */
export function generateTerrain(rng, config) {
  const { width, height } = config.world;
  const t = config.terrain;
  const heights = new Float32Array(width);

  const seeds = t.octaves.map((_, i) => rng.range(0, 1000) + i * 17.13);

  for (let x = 0; x < width; x += 1) {
    let y = t.baseHeight;
    for (let i = 0; i < t.octaves.length; i += 1) {
      const oct = t.octaves[i];
      y += (valueNoise(x / oct.wavelength, seeds[i]) * 2 - 1) * oct.amplitude;
    }
    heights[x] = y;
  }

  flattenPad(heights, t.playerSpawnX, t.spawnPadWidth, t.spawnPadBlend);
  flattenPad(heights, t.aiSpawnX, t.spawnPadWidth, t.spawnPadBlend);

  for (let x = 0; x < width; x += 1) {
    heights[x] = clamp(heights[x], t.minSurfaceY, t.maxSurfaceY);
  }

  const mask = createTerrainMask(width, height);
  mask.fillFromHeights(heights);
  return { mask, heights };
}

export function slopeDeg(mask, x, dx) {
  const y1 = mask.surfaceY(x);
  const y2 = mask.surfaceY(x + dx);
  // Use absolute run so a leftward sample on flat ground is 0°, not 180°.
  return (Math.atan2(y1 - y2, Math.abs(dx) || 1) * 180) / Math.PI;
}

export function canMoveTo(mask, fromX, toX, config) {
  const dir = Math.sign(toX - fromX) || 1;
  const sample = config.tank.slopeSampleDx * dir;
  const slope = Math.abs(slopeDeg(mask, toX, sample));
  if (slope > config.tank.maxSlopeDeg) return false;
  const surface = mask.surfaceY(toX);
  if (surface >= config.world.height - 2) return false;
  return true;
}

function flattenPad(heights, cx, pad, blend) {
  const width = heights.length;
  const x0 = clamp(Math.round(cx), 0, width - 1);
  const target = heights[x0];
  const half = pad / 2;
  for (let x = 0; x < width; x += 1) {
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
