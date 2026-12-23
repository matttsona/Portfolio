// Street lamps: an iron post, a small cage with a warm flame, and a faint warm pool on the ground. The
// pool is the only warm light outside the windows; the scene flickers the flame itself.

import type { Point } from "../iso";
import { dithered } from "../dither";
import { terrainAt } from "../world";
import { INK, PAPER, WARM, type Raster } from "./raster";

/** Paints a lamp whose foot is on (x, y); returns where its flame is. */
export function paintLantern(r: Raster, x: number, y: number, height: number): Point {
  const z = Math.max(0, terrainAt(x, y).z);
  const foot = y - z;
  // The pool of light on the ground: warm dots thinning out, flattened 2:1.
  r.depthAt = y - 0.5;
  for (let j = -5; j <= 5; j++) {
    for (let i = -11; i <= 11; i++) {
      const d = Math.hypot(i / 11, j / 5.5);
      if (d > 1 || (i === 0 && j === 0)) continue;
      const px = x + i, py = foot + j;
      if (dithered(px, py, 0.4 * (1 - d))) r.put(px, py, WARM);
    }
  }
  r.depthAt = y + 0.4;
  for (let v = 0; v < height; v++) r.put(x, foot - v, INK);
  r.put(x - 1, foot, INK);
  r.put(x + 1, foot, INK);
  r.put(x - 1, foot - 1, INK);
  r.put(x + 1, foot - 1, INK);
  // The cage: a pointed cap, warm glass with its bar, a base on a bracket.
  const top = foot - height;
  r.put(x, top - 4, INK);
  for (let dx = -1; dx <= 1; dx++) r.put(x + dx, top - 3, INK);
  for (let dx = -2; dx <= 2; dx++) r.put(x + dx, top - 2, INK);
  for (let j = -1; j <= 1; j++) {
    r.put(x - 2, top + j, INK);
    r.put(x - 1, top + j, WARM);
    r.put(x, top + j, j === 0 ? INK : WARM);
    r.put(x + 1, top + j, j < 0 ? PAPER : WARM);
    r.put(x + 2, top + j, INK);
  }
  for (let dx = -2; dx <= 2; dx++) r.put(x + dx, top + 2, INK);
  r.put(x - 1, top + 3, INK);
  return { x, y: top };
}
