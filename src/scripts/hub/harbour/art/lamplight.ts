// What the lighthouse's lamp can reach on the island. The lamp never moves, so what stands in its way is
// the same at every angle of the beam: it is worked out once, as the world is painted, and costs the
// frame nothing. From the lamp's height, the light runs out over the height field (the hill, the
// terraces, the houses, the observatory): what lies behind something higher is in its shadow, and the
// walls and roofs turned away from the lamp take none either. Those pixels are marked (SHADED), and the
// lighthouse's negative shows them as they are (layers.ts). Behind the island's silhouette the sea is
// dark too: for each direction, and each step of the beam, the table given back says how far the light goes
// (lights.ts coneOutline stops there). The brightest step stops at the shadow's edge and each fainter one
// runs a little further into it, and all of them draw back along the sea as the lamp turns, so the light
// fades and shortens as it turns onto the island, never cut by a line.

import { CONE_STEPS, SHADE_STEPS, seaPoint, seaPolar, stepReach } from "../lights";
import { HORIZON, LIGHTHOUSE, LIGHTHOUSE_BEAM, LOTS, OBSERVATORY, inIsoRect, frontCorner, groundOf, terrainAt } from "../world";
import { bayer } from "../dither";
import { houseFacesAway } from "./houses";
import { CLEAR, covers, type Raster } from "./raster";
import { LEFT_WALL, type GroundHits } from "./terrain";
import type { Point } from "../iso";

/** Steps of the light's way out, in ground units, and how many (past the island's far side). */
const STEP = 4;
const STEPS = 260;
/** How far before a point the things in its light must stand (steps): a wall does not shade itself. */
const CLEARANCE = 4;
/** The shadow on the sea counts as endless when it is this many times as long as the way to it. */
const LONG = 1.4;
/** The harbour's own works (the breakwater, the pier) are too low to hide the sea: only what stands further out does (ground units). */
const HARBOUR = 130;
/** Gaps in the shadow on the sea narrower than this (directions) are closed: no stripes between the trees. */
const GAP = 40;
/** A shadow on the sea narrower than this (directions) is none: a post or a roof by the quay. */
const SLIVER = 8;
/** The soft edge of the shadows cast on the island: how far it spreads either side of the edge (world px). */
const SOFT = { x: 20, y: 10 } as const;
/** How far into the shadow the faintest step still shows (directions: 12 degrees). */
const PENUMBRA = 24;
/** From there each step draws back to the island's edge over this many directions (18 degrees), not at once. */
const RETREAT = 36;

/** Marks (1 in `marked`, a map the size of `land`) what the lamp does not reach, and gives the beam's reach. */
export function* shadeFromLamp(land: Raster, marked: Uint8Array, hits: GroundHits, lamp: Point): Generator<void, Float32Array, void> {
  const { box, heights } = hits;
  const foot = groundOf(LIGHTHOUSE.x, LIGHTHOUSE.y);
  const origin = { x: foot.a, y: foot.b };
  const lampZ = LIGHTHOUSE.y - lamp.y;

  // The heights with the buildings on them.
  const rows = Math.floor(heights.length / box.width);
  const tops = heights.slice();
  const raise = (x: number, y: number, z: number) => {
    const i = x - box.x, j = y - box.y;
    if (i >= 0 && i < box.width && j >= 0 && j < rows) tops[j * box.width + i] = Math.max(tops[j * box.width + i], z);
  };
  for (const lot of LOTS) {
    const front = frontCorner(lot);
    const z = Math.max(0, terrainAt(Math.round(front.x), Math.round(front.y) - 2).z) + lot.height;
    for (let y = Math.floor(lot.y); y <= front.y; y++) for (let x = Math.floor(lot.x - lot.b); x <= lot.x + lot.a; x++) if (inIsoRect(lot, x, y)) raise(x, y, z);
  }
  for (let y = -9; y <= 9; y++) for (let x = -18; x <= 18; x++) if (Math.hypot(x, y * 2) <= 18) raise(OBSERVATORY.x + x, OBSERVATORY.y + y, OBSERVATORY.z + 34);
  yield;
  // For the sea behind the island the woods count too, as they are drawn (on the island itself they do not:
  // tree by tree, their shadows would only be noise).
  const wooded = tops.slice();
  for (let y = Math.max(box.y, HORIZON); y < box.y + box.height; y++) {
    if (y % 48 === 0) yield;
    for (let x = box.x; x < box.x + box.width; x++) {
      const at = y * land.width + x;
      if (land.colour[at] === CLEAR) continue;
      const row = Math.floor(land.depth[at]) - box.y, z = row + box.y - y;
      if (row >= 0 && row < rows && z > 0) wooded[row * box.width + x - box.x] = Math.max(wooded[row * box.width + x - box.x], z);
    }
  }

  // Along each direction: the steepest line from the lamp to anything met so far on the ground, and the last
  // piece of the island the beam passes over in the picture (it comes down from the lamp: not the same way).
  const steepest = new Float32Array(SHADE_STEPS * STEPS);
  const reach = new Float32Array(SHADE_STEPS).fill(Infinity);
  const p = { x: 0, y: 0 };
  for (let k = 0; k < SHADE_STEPS; k++) {
    if (k % 40 === 39) yield;
    const angle = (k / SHADE_STEPS) * Math.PI * 2;
    const down = stepReach(origin, 0, angle, LIGHTHOUSE_BEAM.reach);
    let slope = -Infinity, all = -Infinity, last = 0;
    for (let s = 0; s < STEPS; s++) {
      const length = (s + 1) * STEP;
      if (seaPoint(p, origin, angle, length)) {
        const x = Math.floor(p.x), y = Math.floor(p.y);
        const i = x - box.x, j = y - box.y;
        if (i >= 0 && i < box.width && j >= 0 && j < rows) {
          const z = tops[j * box.width + i];
          if (z >= 0) slope = Math.max(slope, (z - lampZ) / length);
          const tall = wooded[j * box.width + i];
          if (tall >= 0 && length > HARBOUR) all = Math.max(all, (tall - lampZ) / length);
        }
      }
      if (seaPoint(p, origin, angle, length, lampZ, down)) {
        const x = Math.floor(p.x), y = Math.floor(p.y);
        const i = x - box.x, j = y - box.y;
        const ground = i >= 0 && i < box.width && j >= 0 && j < box.height && hits.kind[j * box.width + i] !== 0;
        if (ground || (last && length - last < STEP * 8 && land.get(x, y) !== CLEAR)) last = length;
      }
      steepest[k * STEPS + s] = slope;
    }
    if (last > HARBOUR && (all >= 0 || -lampZ / all > last * LONG)) reach[k] = last;
  }
  const at = (k: number) => (k + SHADE_STEPS) % SHADE_STEPS;
  /** How many directions in a row are blocked from k on, one way or the other (at most `most`). */
  const run = (table: Float32Array, k: number, way: 1 | -1, most: number) => {
    let n = 0;
    while (n < most && table[at(k + n * way)] !== Infinity) n++;
    return n;
  };
  const raw = reach.slice();
  for (let k = 0; k < SHADE_STEPS; k++) {
    if (raw[k] !== Infinity && run(raw, k, 1, SLIVER) + run(raw, k, -1, SLIVER) - 1 < SLIVER) reach[k] = Infinity;
  }
  for (let k = 0; k < SHADE_STEPS; k++) {
    const before = reach[k];
    if (before === Infinity || reach[(k + 1) % SHADE_STEPS] !== Infinity) continue;
    let gap = 1;
    while (gap <= GAP && reach[(k + gap) % SHADE_STEPS] === Infinity) gap++;
    if (gap > GAP) continue;
    const after = reach[(k + gap) % SHADE_STEPS];
    for (let i = 1; i < gap; i++) reach[(k + i) % SHADE_STEPS] = before + ((after - before) * i) / gap;
  }
  // A row for each step of the beam, its shadow drawn in by its share of the penumbra.
  const table = new Float32Array(CONE_STEPS.length * SHADE_STEPS).fill(Infinity);
  for (let k = 0; k < SHADE_STEPS; k++) {
    const deep = Math.min(run(reach, k, 1, PENUMBRA + RETREAT), run(reach, k, -1, PENUMBRA + RETREAT));
    if (!deep) continue;
    for (let s = 0; s < CONE_STEPS.length; s++) {
      const inside = deep - PENUMBRA * (1 - s / (CONE_STEPS.length - 1));
      // (From no limit at all down to the edge: the beam's end comes in along the sea.)
      if (inside > 0) table[s * SHADE_STEPS + k] = reach[k] * Math.max(1, RETREAT / inside);
    }
  }
  yield;

  // Each pixel of the island, from its own ground point and height.
  const faces = LOTS.map((lot) => ({ depth: Math.fround(frontCorner(lot).y + 0.25), away: houseFacesAway(lot) }));
  const polar = { angle: 0, length: 0 };
  // Per pixel: 1 in a shadow cast on it, 2 in the light; what is turned away is marked at once, all of it.
  const cast = new Uint8Array(box.width * box.height);
  for (let y = Math.max(box.y, HORIZON); y < box.y + box.height; y++) {
    if (y % 24 === 0) yield;
    for (let x = box.x; x < box.x + box.width; x++) {
      const at = y * land.width + x;
      if (land.colour[at] === CLEAR) continue;
      const depth = land.depth[at];
      const here = (y - box.y) * box.width + (x - box.x);
      // A wall of the ground's facing away (unless something on the ground stands in front of it).
      let shaded = hits.kind[here] === LEFT_WALL && Math.abs(depth - box.y - hits.ground[here]) < 1;
      if (!shaded) for (const face of faces) if (face.depth === depth && face.away.some((mask) => covers(mask, x, y))) shaded = true;
      if (shaded) marked[at] = 1;
      else {
        const ground = Math.floor(depth), z = Math.max(0, ground - y);
        seaPolar(polar, origin, x + 0.5, ground);
        const s = Math.min(STEPS, Math.floor(polar.length / STEP)) - CLEARANCE;
        if (s >= 0) {
          const turn = (((polar.angle / (Math.PI * 2)) % 1) + 1) % 1 * SHADE_STEPS;
          const k = Math.floor(turn) % SHADE_STEPS, t = turn - Math.floor(turn);
          const a = steepest[k * STEPS + s], b = steepest[((k + 1) % SHADE_STEPS) * STEPS + s];
          const over = a === -Infinity || b === -Infinity ? Math.max(a, b) : a + (b - a) * t;
          shaded = (z + 1 - lampZ) / polar.length < over;
        }
        cast[here] = shaded ? 1 : 2;
      }
    }
  }

  // The cast shadow's edge, dithered: the share of shadow round a pixel (sums over the box, a window's from
  // its four corners) is the light it loses. The beam keeps the low Bayer pixels in its faint steps
  // (layers.ts), and they are the last to go dark here too: the light dims through its own levels.
  const across = box.width + 1;
  const dark = new Int32Array(across * (box.height + 1)), all = new Int32Array(across * (box.height + 1));
  for (let j = 0; j < box.height; j++) {
    if (j % 48 === 47) yield;
    for (let i = 0, d = 0, n = 0; i < box.width; i++) {
      const c = cast[j * box.width + i];
      if (c) n++;
      if (c === 1) d++;
      dark[(j + 1) * across + i + 1] = dark[j * across + i + 1] + d;
      all[(j + 1) * across + i + 1] = all[j * across + i + 1] + n;
    }
  }
  for (let j = 0; j < box.height; j++) {
    if (j % 32 === 31) yield;
    const top = Math.max(0, j - SOFT.y) * across, low = Math.min(box.height, j + SOFT.y + 1) * across;
    for (let i = 0; i < box.width; i++) {
      if (!cast[j * box.width + i]) continue;
      const left = Math.max(0, i - SOFT.x), right = Math.min(box.width, i + SOFT.x + 1);
      const shadow = (dark[low + right] - dark[low + left] - dark[top + right] + dark[top + left]) / (all[low + right] - all[low + left] - all[top + right] + all[top + left]);
      const x = box.x + i, y = box.y + j;
      if (bayer(x, y) >= (1 - shadow) * 64) marked[y * land.width + x] = 1;
    }
  }
  return table;
}
