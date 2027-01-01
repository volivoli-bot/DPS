/**
 * Pixel mask of solid terrain. 1 = solid, 0 = empty.
 * Craters are carved per-pixel so destruction stays accurate at any zoom/DPR.
 */
export const KIND_EMPTY = 0;
export const KIND_DIRT = 1;
export const KIND_GIRDER = 2;

export function createTerrainMask(width, height, fill = 0) {
  const data = new Uint8Array(width * height);
  const kind = new Uint8Array(width * height);
  if (fill) {
    data.fill(fill);
    kind.fill(KIND_DIRT);
  }

  const mask = {
    width,
    height,
    data,
    kind,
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

    setSolid(x, y, solid, cellKind = KIND_DIRT) {
      if (!mask.inBounds(x, y)) return;
      const i = y * width + x;
      data[i] = solid ? 1 : 0;
      kind[i] = solid ? cellKind : KIND_EMPTY;
      mask.dirty = true;
    },

    kindAt(x, y) {
      const ix = x | 0;
      const iy = y | 0;
      if (!mask.inBounds(ix, iy)) return KIND_EMPTY;
      return kind[iy * width + ix];
    },

    fillFromHeights(heights) {
      data.fill(0);
      kind.fill(KIND_EMPTY);
      for (let x = 0; x < width; x += 1) {
        const surface = clamp(Math.round(heights[x]), 0, height);
        for (let y = surface; y < height; y += 1) {
          const i = y * width + x;
          data[i] = 1;
          kind[i] = KIND_DIRT;
        }
      }
      mask.dirty = true;
    },

    fillRect(x0, y0, x1, y1, cellKind = KIND_DIRT) {
      const minX = clamp(Math.floor(Math.min(x0, x1)), 0, width - 1);
      const maxX = clamp(Math.ceil(Math.max(x0, x1)), 0, width - 1);
      const minY = clamp(Math.floor(Math.min(y0, y1)), 0, height - 1);
      const maxY = clamp(Math.ceil(Math.max(y0, y1)), 0, height - 1);
      for (let y = minY; y <= maxY; y += 1) {
        for (let x = minX; x <= maxX; x += 1) {
          const i = y * width + x;
          data[i] = 1;
          kind[i] = cellKind;
        }
      }
      mask.dirty = true;
    },

    fillEllipse(cx, cy, rx, ry, solid = true, cellKind = KIND_DIRT) {
      const minX = Math.max(0, Math.floor(cx - rx));
      const maxX = Math.min(width - 1, Math.ceil(cx + rx));
      const minY = Math.max(0, Math.floor(cy - ry));
      const maxY = Math.min(height - 1, Math.ceil(cy + ry));
      const rx2 = Math.max(1, rx * rx);
      const ry2 = Math.max(1, ry * ry);
      for (let y = minY; y <= maxY; y += 1) {
        for (let x = minX; x <= maxX; x += 1) {
          const dx = x + 0.5 - cx;
          const dy = y + 0.5 - cy;
          if ((dx * dx) / rx2 + (dy * dy) / ry2 <= 1) {
            const i = y * width + x;
            data[i] = solid ? 1 : 0;
            kind[i] = solid ? cellKind : KIND_EMPTY;
          }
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
              kind[i] = KIND_EMPTY;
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
          const i = y * width + x;
          if (data[i] === 1) {
            if (write !== y) {
              const dest = write * width + x;
              data[dest] = 1;
              kind[dest] = kind[i];
              data[i] = 0;
              kind[i] = KIND_EMPTY;
            }
            write -= 1;
          }
        }
        for (let y = write; y >= 0; y -= 1) {
          const i = y * width + x;
          data[i] = 0;
          kind[i] = KIND_EMPTY;
        }
      }
      mask.dirty = true;
    },

    clone() {
      const copy = createTerrainMask(width, height);
      copy.data.set(data);
      copy.kind.set(kind);
      return copy;
    },
  };

  return mask;
}

function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}
