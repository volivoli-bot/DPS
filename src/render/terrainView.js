/**
 * Offscreen terrain bitmap rebuilt from the pixel mask when dirty.
 */
export function createTerrainView(config) {
  const canvas = document.createElement('canvas');
  canvas.width = config.world.width;
  canvas.height = config.world.height;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  const image = ctx.createImageData(config.world.width, config.world.height);

  return {
    canvas,
    rebuild(mask) {
      if (!mask.dirty && canvas._ready) return;
      paintMask(image, mask, config);
      ctx.putImageData(image, 0, 0);
      mask.dirty = false;
      canvas._ready = true;
    },
  };
}

function paintMask(image, mask, config) {
  const { width, height } = mask;
  const data = image.data;
  const top = hexToRgb(config.render.terrainHighlight);
  const mid = hexToRgb(config.render.terrain);
  const dark = hexToRgb(config.render.terrainDark);
  const deep = hexToRgb(config.render.terrainDeep);
  const band = config.terrain.strataBandPx;

  for (let x = 0; x < width; x += 1) {
    const surface = mask.surfaceY(x);
    for (let y = 0; y < height; y += 1) {
      const i = (y * width + x) * 4;
      if (mask.data[y * width + x] === 0) {
        data[i + 3] = 0;
        continue;
      }
      const depth = y - surface;
      let rgb = mid;
      if (depth <= 2) rgb = top;
      else if (depth > band * 3) rgb = deep;
      else if (Math.floor(depth / band) % 2 === 1) rgb = dark;
      data[i] = rgb.r;
      data[i + 1] = rgb.g;
      data[i + 2] = rgb.b;
      data[i + 3] = 255;
    }
  }
}

function hexToRgb(hex) {
  const n = hex.replace('#', '');
  return {
    r: parseInt(n.slice(0, 2), 16),
    g: parseInt(n.slice(2, 4), 16),
    b: parseInt(n.slice(4, 6), 16),
  };
}
