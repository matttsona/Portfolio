// The night sky behind the island: a glow rising from the horizon and the horizon's line, a river of
// faint stars (the Milky Way), many small stars thinning towards the horizon, a few bright ones with
// their cross of rays, hinted constellations around the named stars, the far shores on the horizon with
// their village lights, and the moon with its craters and its halo. The stars that twinkle and the
// named stars are left out: the scene draws them, since they change.

import type { Point } from "../iso";
import { dithered } from "../dither";
import { HORIZON, MOON, STARS, WORLD } from "../world";
import { fbm, hash2, random } from "./noise";
import { INK, PAPER, WARM, type Raster } from "./raster";

export interface Twinkle {
  x: number;
  y: number;
  /** Seconds offset of its twinkle. */
  phase: number;
  /** 1: a single pixel; 2: a small cross. */
  size: 1 | 2;
}

export interface SkyPicture {
  twinkles: Twinkle[];
}

/** Rows over the horizon the glow rises. */
const GLOW = 56;

const star = (id: string): Point => {
  const s = STARS.find((t) => t.id === id)!;
  return { x: s.x, y: s.y };
};
const AI = star("ai");
const WETWARE = star("wetware");
/** Lines between named stars and a few plain ones. */
const CONSTELLATIONS: Point[][] = [
  // Around the AI star: a small kite with a tail.
  [AI, { x: AI.x - 24, y: AI.y - 21 }, { x: AI.x - 51, y: AI.y - 9 }, { x: AI.x - 36, y: AI.y + 24 }, AI, { x: AI.x + 51, y: AI.y + 15 }, { x: AI.x + 87, y: AI.y + 3 }],
  // Around the Wetware star: a branching line, like a nerve.
  [{ x: WETWARE.x - 48, y: WETWARE.y + 24 }, WETWARE, { x: WETWARE.x + 39, y: WETWARE.y - 18 }, { x: WETWARE.x + 75, y: WETWARE.y - 9 }],
  [WETWARE, { x: WETWARE.x + 21, y: WETWARE.y + 36 }],
  [{ x: WETWARE.x + 39, y: WETWARE.y - 18 }, { x: WETWARE.x + 51, y: WETWARE.y - 45 }],
];

/** Whether a point is this far from what must stand alone in the sky. */
type Clear = (x: number, y: number, radius: number) => boolean;
const clearOf: Clear = (x, y, radius) => STARS.every((s) => Math.hypot(s.x - x, s.y - y) > radius) && Math.hypot(MOON.x - x, MOON.y - y) > MOON.r + 15;

/** A sky's extent: its width, the row it starts at (it ends at the horizon), and how far down its river of stars runs at a column. */
export interface SkyFrame {
  width: number;
  top: number;
  river(x: number): number;
}
const TOWN_SKY: SkyFrame = { width: WORLD.width, top: 0, river: (x) => 12 + x * 0.12 };

/** The night: a glow rising from the horizon, and the horizon's own line. */
export function* paintNight(r: Raster, { width, top }: SkyFrame): Generator<void, void, void> {
  for (let y = top; y < HORIZON; y++) {
    if (y % 6 === 5) yield;
    const d = HORIZON - y;
    const glow = d < GLOW ? ((GLOW - d) / GLOW) ** 2.6 * 0.2 : 0;
    for (let x = 0; x < width; x++) r.put(x, y, d === 1 || (glow > 0 && dithered(x, y, glow)) ? INK : PAPER);
  }
}

/** As many stars to a stretch of sky as over the town, whatever its size. */
const asOverTheTown = (count: number, { width, top }: SkyFrame) => Math.round((count * width * (HORIZON - top)) / (WORLD.width * HORIZON));

/** The stars of a sky, all but the named ones: the river, then the small ones, which end where the coast rises. Returns those that twinkle. */
export function* paintStars(r: Raster, sky: SkyFrame, clear: Clear, coast?: Int16Array): Generator<void, Twinkle[], void> {
  const { width, top, river } = sky;
  // The Milky Way: a diagonal river of faint single stars, clotted in places, never a texture.
  const dust = random(311);
  for (let i = 0, n = asOverTheTown(30000, sky); i < n; i++) {
    const x = Math.floor(dust() * width);
    const y = top + Math.floor(dust() * (HORIZON - 30 - top));
    const band = Math.abs(y - river(x)) / 70;
    if (band >= 1) continue;
    const chance = (1 - band) ** 2 * (0.25 + fbm(x, y, 40, 5) ** 2 * 1.4) * 0.5;
    if (dust() < chance && clear(x, y, 14) && r.get(x - 1, y) !== INK && r.get(x, y - 1) !== INK && r.get(x + 1, y - 1) !== INK) r.put(x, y, INK);
    if (i % 1500 === 1499) yield;
  }
  // Small stars, thinning towards the horizon; none on the far coasts.
  const rand = random(1729);
  const twinkles: Twinkle[] = [];
  for (let i = 0, n = asOverTheTown(6500, sky); i < n; i++) {
    if (i % 1500 === 1499) yield;
    const x = Math.floor(rand() * width);
    const y = top + Math.floor(rand() ** 1.25 * (HORIZON - 8 - top));
    if (!clear(x, y, 10) || y >= HORIZON - (coast?.[x] ?? 0) - 3) continue;
    const roll = rand();
    if (roll < 0.06) {
      twinkles.push({ x, y, phase: rand() * 10, size: roll < 0.012 ? 2 : 1 });
      continue;
    }
    r.put(x, y, INK);
    if (roll > 0.985) {
      // A bright one: a cross of rays, the longest with a dim tip.
      r.put(x - 1, y, INK);
      r.put(x + 1, y, INK);
      r.put(x, y - 1, INK);
      r.put(x, y + 1, INK);
      if (roll > 0.995) {
        for (const [dx, dy] of [[-3, 0], [3, 0], [0, -3], [0, 3]]) r.put(x + dx, y + dy, INK);
      }
    }
  }
  return twinkles;
}

/** Paints the town's sky (a generator: it pauses between bands of rows, see paintTerrain). */
export function* paintSky(r: Raster): Generator<void, SkyPicture, void> {
  r.depthAt = 0;
  yield* paintNight(r, TOWN_SKY);
  const coast = coastHeights();
  const twinkles = yield* paintStars(r, TOWN_SKY, clearOf, coast);
  yield;
  // Constellations: dotted lines, a pixel in four, and their plain stars small crosses.
  for (const line of CONSTELLATIONS) {
    for (let k = 0; k + 1 < line.length; k++) {
      const p = line[k], q = line[k + 1];
      const length = Math.hypot(q.x - p.x, q.y - p.y);
      for (let d = 8; d < length - 8; d += 4) r.put(Math.round(p.x + ((q.x - p.x) * d) / length), Math.round(p.y + ((q.y - p.y) * d) / length), INK);
    }
    for (const p of line) {
      if (STARS.some((s) => s.x === p.x && s.y === p.y)) continue;
      for (const [dx, dy] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]]) r.put(p.x + dx, p.y + dy, INK);
    }
  }
  yield;
  paintCoasts(r, coast);
  yield;
  paintMoon(r, MOON);
  return { twinkles };
}

/**
 * The far shores on the horizon, west and east: how many rows each column rises above it. Low hills,
 * a headland to the east; open sea in the middle, behind the island.
 */
export function coastHeights(): Int16Array {
  const heights = new Int16Array(WORLD.width);
  const hills = [
    { from: 0, to: 800, peak: 430, height: 33 },
    { from: 0, to: 560, peak: 220, height: 21 },
    { from: 0, to: 200, peak: 60, height: 26 },
    { from: 1700, to: WORLD.width, peak: 2020, height: 45 },
    { from: 1820, to: 1990, peak: 1914, height: 27 },
    { from: 2250, to: WORLD.width, peak: 2400, height: 30 },
  ];
  for (let x = 0; x < WORLD.width; x++) {
    let h = 0;
    for (const hill of hills) {
      if (x < hill.from || x >= hill.to) continue;
      const side = x < hill.peak ? (x - hill.from) / Math.max(1, hill.peak - hill.from) : (hill.to - x) / (hill.to - hill.peak);
      h = Math.max(h, hill.height * Math.sin((Math.max(0, side) * Math.PI) / 2) ** 1.4 * (0.82 + fbm(x, 0, 27, 41) * 0.36));
    }
    heights[x] = Math.round(h);
  }
  return heights;
}

/** The far shores: dark land, a moonlit rim broken by trees, a haze at their feet and a few village lights. */
function paintCoasts(r: Raster, heights: Int16Array): void {
  const rand = random(4711);
  for (let x = 0; x < WORLD.width; x++) {
    const h = heights[x];
    if (h <= 0) continue;
    const top = HORIZON - h;
    for (let y = top; y < HORIZON; y++) {
      const haze = (y - top) / Math.max(1, h);
      r.put(x, y, y === top && (x % 3 !== 0 || hash2(x, 3, 5) < 0.6) ? INK : dithered(x, y, 0.03 + haze ** 3 * 0.16) ? INK : PAPER);
    }
    // A tree now and then on the skyline.
    if (h > 6 && hash2(x, 1, 77) < 0.05) {
      const tall = 2 + Math.floor(hash2(x, 4, 77) * 3);
      for (let k = 1; k <= tall; k++) r.put(x, top - k, INK);
      if (hash2(x, 2, 77) < 0.5) r.put(x + 1, top - 1, INK);
      if (tall > 3) r.put(x - 1, top - 2, INK);
    }
  }
  // Village lights: little clusters by the water.
  for (const [from, to, count] of [[90, 600, 16], [1760, 2300, 20]] as const) {
    for (let k = 0; k < count; k++) {
      const x = Math.floor(from + rand() * (to - from));
      const h = heights[x];
      if (h < 4) continue;
      const y = HORIZON - 2 - Math.floor(rand() * Math.min(8, h - 3));
      r.put(x, y, WARM);
      if (rand() < 0.3) r.put(x + 2, y, WARM);
    }
  }
}

export function paintMoon(r: Raster, { x: cx, y: cy, r: radius }: { x: number; y: number; r: number }): void {
  // The halo: rings of sparse dots.
  for (let y = cy - radius * 3; y <= cy + radius * 3; y++) {
    for (let x = cx - radius * 3; x <= cx + radius * 3; x++) {
      const d = Math.hypot(x + 0.5 - cx, y + 0.5 - cy) / radius;
      if (d <= 1 || d > 2.7) continue;
      if (dithered(x, y, 0.22 * ((2.7 - d) / 1.7) ** 2)) r.put(x, y, INK);
      else r.put(x, y, PAPER);
    }
  }
  // The disc: bright, its maria darker patches, craters with a lit rim, its terminator a dither on the right.
  const craters = [[-0.35, -0.3, 0.16], [0.1, 0.4, 0.12], [-0.5, 0.25, 0.1], [0.05, -0.55, 0.09]];
  for (let y = cy - radius; y <= cy + radius; y++) {
    for (let x = cx - radius; x <= cx + radius; x++) {
      const dx = (x + 0.5 - cx) / radius, dy = (y + 0.5 - cy) / radius;
      const d = Math.hypot(dx, dy);
      if (d > 1) continue;
      const mare = fbm(x * 1.2, y * 1.2, 13, 23) > 0.58;
      const terminator = dx > 0.35 ? (dx - 0.35) / 0.65 : 0;
      let level = 0.94 - terminator * 0.78 - (mare ? 0.32 : 0);
      for (const [kx, ky, kr] of craters) {
        const k = Math.hypot(dx - kx, dy - ky) / kr;
        if (k < 1) level = k > 0.7 ? (dy - ky < 0 ? 0.3 : 1) : level - 0.25;
      }
      r.put(x, y, d > 0.94 || dithered(x, y, level) ? INK : PAPER);
    }
  }
}
