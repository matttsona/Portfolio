// Boulders on the beaches and at the cliffs' feet: lumpy shapes, moonlit on their upper left, dark on
// the right, outlined in ink; small ones are a few pixels.

import { dithered } from "../dither";
import { hash2 } from "./noise";
import { INK, PAPER, type Raster } from "./raster";

/** A boulder resting on (x, y) at ground height z, `size` pixels across. */
export function paintBoulder(r: Raster, x: number, y: number, z: number, size: number, seed: number): void {
  r.depthAt = y + 0.05;
  const rx = size / 2, ry = Math.max(1.5, size * 0.38);
  const cy = y - z - ry + 1;
  for (let j = Math.floor(-ry) - 1; j <= Math.ceil(ry); j++) {
    for (let i = Math.floor(-rx) - 1; i <= Math.ceil(rx); i++) {
      const wobble = 1 + (hash2(i + seed, j, 101) - 0.5) * 0.25;
      const dx = (i + 0.5) / rx, dy = (j + 0.5) / ry;
      const d = (dx * dx + dy * dy) * wobble;
      if (d > 1) continue;
      const px = x + i, py = Math.round(cy + j);
      const rim = d > 0.62;
      const lit = -dx * 0.6 - dy * 0.8;
      // A crack across the bigger ones, from the upper left.
      const crack = size > 6 && Math.abs(i - j * 1.6 - (hash2(seed, 0, 103) - 0.5) * rx) < 0.5 && d < 0.5;
      const c = rim && (dx < 0.3 || dy > 0.3) ? INK : crack ? PAPER : dithered(px, py, Math.max(0.04, 0.2 + lit * 0.35)) ? INK : PAPER;
      r.put(px, py, c);
    }
  }
}

/**
 * A rock standing in the sea, `width` pixels across at the waterline (x, y): a jagged crown, its west
 * faces moonlit and its east faces dark, split by a crack or two, with a ring of broken foam at its foot.
 */
export function paintSeaStack(r: Raster, x: number, y: number, width: number, seed: number): void {
  r.depthAt = y + 0.05;
  const half = Math.max(2, Math.round(width / 2));
  const height = Math.max(3, Math.round(width * 0.62));
  const peak = Math.round((hash2(seed, 1, 7) - 0.6) * half * 0.6); // the crown's highest point, a little west
  const tops: number[] = [];
  for (let i = -half; i <= half; i++) {
    const t = i / (half + 0.5);
    const shoulder = Math.pow(Math.max(0, 1 - t * t), 0.6);
    const jag = (hash2(seed, i >> 1, 13) - 0.5) * 0.35;
    const lean = 1 - Math.abs(i - peak) / (half * 2.2);
    tops.push(Math.round(y - height * Math.max(0.12, shoulder * (0.7 + jag) * lean + 0.12)));
  }
  for (let i = -half; i <= half; i++) {
    const top = tops[i + half];
    const west = i <= peak;
    for (let py = top; py <= y; py++) {
      const px = x + i;
      const edge = py === top || i === -half || (i === half && py > top);
      const crack = (i === peak + 2 || i === peak - Math.round(half / 2)) && py > top + 2 && hash2(px, py, seed) < 0.7;
      let c: number;
      if (edge) c = INK;
      else if (crack) c = west ? PAPER : INK;
      else if (west && (py - top) % 5 === 4 && hash2(px >> 1, py, seed) < 0.75) c = PAPER; // the strata's ledges
      else if (west) c = dithered(px, py, 0.55 - ((py - top) / (y - top + 1)) * 0.3) ? INK : PAPER;
      else if ((py - top) % 5 === 4 && hash2(px >> 1, py, seed) < 0.4) c = INK;
      else c = dithered(px, py, 0.06) ? INK : PAPER;
      r.put(px, py, c);
    }
  }
  // The foam: broken lines either side of the foot, and a shorter one below.
  r.depthAt = y + 0.04;
  for (let i = -half - 7; i <= half + 7; i++) {
    if (Math.abs(i) <= half - 1) continue;
    if (hash2(seed, i, 29) < 0.35) continue;
    r.put(x + i, y + 1, INK);
  }
  for (let i = -half + 1; i <= half - 1; i++) if (hash2(seed, i, 31) > 0.45) r.put(x + i, y + 2, INK);
  for (let i = -half - 3; i <= half + 3; i++) if (hash2(seed, i, 37) > 0.7) r.put(x + i, y + 4, INK);
}
