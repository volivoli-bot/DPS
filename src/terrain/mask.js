/**
 * Pixel mask of solid terrain. 1 = solid, 0 = empty.
 * Craters are carved per-pixel so destruction stays accurate at any zoom/DPR.
 */
export function createTerrainMask(width, height, fill = 0) {
  const data = new Uint8Array(width * height);
  if (fill) data.fill(fill);

  const mask = {
    width,
    height,
    data,
    dirty: true,

    index(x, y) {
      return y * width + x;
    },

    inBounds(x, y) {
      return x >= 0 && y >= 0 && x < width && y < height;
    },

    isSolid(x, y) {
      const ix = x | 0;
      const iy = y | 0;
      if (ix < 0 || ix >= width) return false;
      if (iy >= height) return true;
      if (iy < 0) return false;
      return data[iy * width + ix] === 1;
    },

    isSolidAt(x, y) {
      return mask.isSolid(Math.floor(x), Math.floor(y));
    },

    setSolid(x, y, solid) {
      if (!mask.inBounds(x, y)) return;
      data[y * width + x] = solid ? 1 : 0;
      mask.dirty = true;
    },

    fillFromHeights(heights) {
      data.fill(0);
      for (let x = 0; x < width; x += 1) {
        const surface = clamp(Math.round(heights[x]), 0, height);
        for (let y = surface; y < height; y += 1) {
          data[y * width + x] = 1;
        }
      }
      mask.dirty = true;
    },

    surfaceY(x) {
      const ix = clamp(Math.round(x), 0, width - 1);
      for (let y = 0; y < height; y += 1) {
        if (data[y * width + ix] === 1) return y;
      }
      return height;
    },

    carveCircle(cx, cy, radius) {
      const r = Math.max(0, radius);
      const r2 = r * r;
      const minX = Math.max(0, Math.floor(cx - r));
      const maxX = Math.min(width - 1, Math.ceil(cx + r));
      const minY = Math.max(0, Math.floor(cy - r));
      const maxY = Math.min(height - 1, Math.ceil(cy + r));
      let carved = 0;
      for (let y = minY; y <= maxY; y += 1) {
        for (let x = minX; x <= maxX; x += 1) {
          const dx = x + 0.5 - cx;
          const dy = y + 0.5 - cy;
          if (dx * dx + dy * dy <= r2) {
            const i = y * width + x;
            if (data[i] === 1) {
              data[i] = 0;
              carved += 1;
            }
          }
        }
      }
      if (carved) mask.dirty = true;
      return carved;
    },

    /**
     * Column-wise pixel sand: solid pixels fall to the bottom of each column.
     * Prevents floating shelves after a crater undercuts the surface.
     */
    collapseColumns() {
      for (let x = 0; x < width; x += 1) {
        let write = height - 1;
        for (let y = height - 1; y >= 0; y -= 1) {
          if (data[y * width + x] === 1) {
            if (write !== y) {
              data[write * width + x] = 1;
              data[y * width + x] = 0;
            }
            write -= 1;
          }
        }
        for (let y = write; y >= 0; y -= 1) {
          data[y * width + x] = 0;
        }
      }
      mask.dirty = true;
    },

    clone() {
      const copy = createTerrainMask(width, height);
      copy.data.set(data);
      return copy;
    },
  };

  return mask;
}

function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}
