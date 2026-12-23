// The lighthouse on the rocky arm: a stone plinth, a tapering round tower in broad bands (moonlit on the
// left) with seams that follow its roundness, small windows with sills climbing it and an arched door at
// its foot, a gallery on corbels with its railing, the lantern room with its glazing bars around a warm
// lamp, a ribbed cap, a vent ball and a lightning rod. Returns where the lamp is: the beam's origin.

import type { Point } from "../iso";
import { dithered } from "../dither";
import { LIGHTHOUSE } from "../world";
import { INK, PAPER, WARM, type Raster } from "./raster";

const HEIGHT = 69;
const BASE = 10; // radius at the foot
const TOP = 7; // radius under the gallery
const PLINTH = 6;

/** The box (world px) the lighthouse is painted in, from its plinth to its rod. */
export const LIGHTHOUSE_BOX = { x: LIGHTHOUSE.x - BASE - 8, y: LIGHTHOUSE.y - LIGHTHOUSE.z - PLINTH - HEIGHT - 40, width: (BASE + 8) * 2, height: PLINTH + HEIGHT + 40 + BASE + 2 } as const;

export function paintLighthouse(r: Raster): Point {
  const cx = LIGHTHOUSE.x, cy = LIGHTHOUSE.y - LIGHTHOUSE.z;
  r.depthAt = LIGHTHOUSE.y + BASE / 2;

  // The plinth: a low drum of dressed stone, in courses.
  drum(r, cx, cy, BASE + 4, PLINTH, (x, y, t, row) => (row === 0 ? INK : row % 3 === 0 ? (t < 0.2 ? INK : PAPER) : dithered(x, y, Math.max(0.05, 0.55 - (t + 1) * 0.25)) ? INK : PAPER));

  // The tower.
  const foot = cy - PLINTH;
  for (let v = 0; v < HEIGHT; v++) {
    const radius = BASE + (TOP - BASE) * (v / HEIGHT);
    const band = Math.floor(v / 12) % 2 === 0; // light and dark bands
    const y = foot - v;
    const reach = Math.ceil(radius);
    for (let dx = -reach; dx < reach; dx++) {
      const t = (dx + 0.5) / radius;
      if (Math.abs(t) > 1) continue;
      const x = cx + dx;
      const edge = dx === -reach || dx === reach - 1;
      let c: number;
      if (edge) c = INK;
      else if (band) c = t < -0.55 ? (dithered(x, y, 0.85) ? INK : PAPER) : dithered(x, y, Math.max(0.06, 0.8 - (t + 1) * 0.36)) ? INK : PAPER;
      else c = t < -0.6 && dithered(x, y, 0.25) ? INK : dithered(x, y, Math.max(0, 0.16 - (t + 1) * 0.08)) ? INK : PAPER;
      r.put(x, y, c);
    }
    // The bands' seams follow the tower's roundness.
    if (v % 12 === 0 && v > 0) {
      for (let dx = -reach + 1; dx < reach - 1; dx++) r.put(cx + dx, y + Math.round(Math.sqrt(Math.max(0, 1 - ((dx + 0.5) / radius) ** 2)) * 2) - 1, INK);
    }
  }
  // Windows climbing the tower, each with a frame and a bright sill, and the arched door at its foot.
  for (const [v, dx] of [[20, -4], [38, 1], [55, -3]] as const) {
    r.rect(cx + dx - 1, foot - v - 5, 4, 6, () => INK);
    r.rect(cx + dx, foot - v - 4, 2, 4, () => PAPER);
    r.rect(cx + dx - 1, foot - v + 1, 4, 1, () => PAPER);
  }
  r.rect(cx - 6, foot - 10, 6, 10, (x, y) => {
    const i = x - (cx - 6), j = y - (foot - 10);
    if (j === 0) return i === 0 || i === 5 ? -1 : INK;
    if (j === 1 && (i === 0 || i === 5)) return INK;
    if (i === 0 || i === 5) return INK;
    return i === 3 && j === 5 ? INK : PAPER;
  });

  // The gallery on its corbels, its railing; then the lantern room and the cap.
  const g = foot - HEIGHT;
  for (let dx = -TOP - 1; dx <= TOP; dx += 2) r.put(cx + dx, g + 1, INK);
  drum(r, cx, g, TOP + 5, 3, (x, y, _t, row) => (row === 0 || y === g - 2 ? INK : dithered(x, y, 0.35) ? INK : PAPER));
  for (let dx = -(TOP + 5); dx < TOP + 5; dx += 2) for (let k = 4; k <= 6; k++) r.put(cx + dx, g - k, INK);
  for (let dx = -(TOP + 5); dx < TOP + 5; dx++) r.put(cx + dx, g - 7, INK);
  // The lantern room: glazing bars around a warm lamp, the lens's bright core in its middle.
  for (let v = 0; v < 11; v++) {
    for (let dx = -6; dx < 6; dx++) {
      const x = cx + dx, y = g - 4 - v;
      const bar = dx === -6 || dx === 5 || dx === -2 || dx === 2 || v === 0 || v === 10;
      r.put(x, y, bar ? INK : WARM);
    }
  }
  // The cap: a ribbed dome, the vent ball and the rod.
  for (let v = 0; v < 7; v++) {
    const half = Math.round(8 * Math.sqrt(1 - (v / 7) ** 2));
    for (let dx = -half; dx < half; dx++) {
      const x = cx + dx, y = g - 15 - v;
      const rib = Math.abs(dx) % 3 === 0;
      r.put(x, y, dx === -half || dx === half - 1 || v === 0 ? INK : rib ? (dx < 0 ? PAPER : INK) : dithered(x, y, dx < 0 ? 0.55 : 0.1) ? INK : PAPER);
    }
  }
  r.rect(cx - 2, g - 25, 3, 3, (x, y) => (x === cx - 2 || y === g - 25 ? INK : PAPER));
  for (let k = 26; k <= 31; k++) r.put(cx - 1, g - k, INK);
  r.put(cx - 2, g - 29, INK);
  r.put(cx, g - 29, INK);
  return { x: cx - 0.5, y: g - 9 };
}

/** A short round drum: its front edge an ellipse, shaded by `shade(x, y, t, rowFromBottom)`. */
function drum(r: Raster, cx: number, cy: number, radius: number, height: number, shade: (x: number, y: number, t: number, row: number) => number): void {
  for (let dx = -radius; dx < radius; dx++) {
    const t = (dx + 0.5) / radius;
    const bottom = Math.round(cy + (radius / 2) * Math.sqrt(Math.max(0, 1 - t * t)));
    const top = Math.round(cy - (radius / 2) * Math.sqrt(Math.max(0, 1 - t * t))) - height;
    for (let y = top; y <= bottom; y++) {
      const x = cx + dx;
      const row = bottom - y;
      const onTop = y < bottom - height;
      const edge = dx === -radius || dx === radius - 1 || y === top;
      r.put(x, y, edge ? INK : onTop ? (dithered(x, y, 0.08) ? INK : PAPER) : shade(x, y, t, row));
    }
  }
}
