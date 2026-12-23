// The town's houses: walls moonlit on the left (an even dither, stone courses or boards) and dark on the
// right, with a plinth at their foot and the eaves' shadow under the roof; tiled gable roofs whose lit
// slopes show their courses and joints; windows with frames, sills and lintels (shutters on some, a
// balcony on the tall houses, flower boxes on the cottages), doors with a step, chimneys with their
// courses, and a few special buildings — a bell tower with a clock, its belfry and a pyramid roof, a
// chapel with tall arched windows, a rose window and its bell cote, low boat sheds of boards. Every
// window and door follows its wall's 2:1 steps. Every pane is painted as PANE, so paint-world.ts can
// make the lit picture from the dark one; each window's box is recorded for the scene to light it.

import { frontCorner, terrainAt, type Lot } from "../world";
import { dithered } from "../dither";
import type { Point } from "../iso";
import { hash2 } from "./noise";
import { HUNG, INK, OPEN, PANE, PAPER, polygon, type Mask, type Raster, type Shade } from "./raster";
import { corners, gableRoof, leftWall, rightWall, wallFoot, type BoxCorners } from "./shapes";

/** A window as painted: its box in world pixels (the scene lights it by copying that box). */
export interface PaintedWindow {
  x: number;
  y: number;
  width: number;
  height: number;
  owner: string;
}

const mod = (n: number, m: number) => ((n % m) + m) % m;

type WallStyle = "plaster" | "wash" | "stone" | "boards";
type RoofStyle = "stripes" | "bright" | "scales";

/** The moonlit wall. */
function litWall(style: WallStyle): Shade {
  switch (style) {
    case "plaster":
      return (x, y) => (dithered(x, y, 0.5) ? INK : PAPER);
    case "wash":
      return (x, y) => (dithered(x, y, 0.3) ? INK : PAPER);
    case "stone":
      // Courses of 4 rows, joints every 6 staggered by 3, the top row of each stone catching the light.
      return (x, y) => {
        const course = mod(y, 4);
        if (course === 0) return PAPER;
        if (mod(x + (mod(Math.floor(y / 4), 2) ? 3 : 0), 6) === 0) return PAPER;
        return course === 1 || dithered(x, y, 0.62) ? INK : PAPER;
      };
    case "boards":
      return (x, y) => (mod(x, 3) === 0 ? PAPER : mod(x, 3) === 1 || dithered(x, y, 0.5) ? INK : PAPER);
  }
}

/** The wall in shadow: dark, with only a trace of its texture. */
function shadowWall(style: WallStyle): Shade {
  switch (style) {
    case "stone":
      return (x, y) => (mod(y, 4) === 1 && dithered(x, y, 0.5) ? INK : PAPER);
    case "boards":
      return (x, y) => (mod(x, 3) === 1 && dithered(x, y, 0.5) ? INK : PAPER);
    default:
      return (x, y) => (dithered(x, y, 1 / 16) ? INK : PAPER);
  }
}

/**
 * Roof tiles in courses parallel to the eave, 4 rows a course: a dark line under each course, the tiles'
 * joints staggered course by course. The lit slope is bright; the dark one only shows its courses.
 */
function roofShade(facing: "a" | "b", lit: boolean, style: RoofStyle): Shade {
  return (x, y) => {
    const course = facing === "b" ? 2 * y - x : 2 * y + x; // constant along the eave
    const row = mod(course, 8); // 0–1: the gap under a course, 2–7: the tiles
    const index = Math.floor(course / 8);
    const along = facing === "b" ? x : -x;
    const joint = mod(along + index * 3, 6) === 0;
    if (!lit) return row < 2 && dithered(x, y, 0.5) ? INK : joint && row === 7 && dithered(x, y, 0.5) ? INK : PAPER;
    if (row < 2) return PAPER;
    switch (style) {
      case "bright":
        return joint && row > 3 ? PAPER : INK;
      case "stripes":
        return row < 4 || (!joint && dithered(x, y, 0.5)) ? INK : PAPER;
      case "scales":
        // Round-ended tiles: the joint opens out at each tile's lower end.
        return (joint && row > 3) || (row === 7 && mod(along + index * 3, 6) === 1) ? PAPER : INK;
    }
  };
}

interface Wall {
  from: Point;
  dir: 1 | -1;
  width: number;
}

const wallOf = (c: BoxCorners, side: "left" | "right"): Wall =>
  side === "left" ? { from: c.left, dir: 1, width: c.front.x - c.left.x } : { from: c.front, dir: -1, width: c.right.x - c.front.x };

/** A mark on a wall: `w` columns from column `u`, rows `v`..`v + h − 1` above the foot. */
function onWall(r: Raster, wall: Wall, u: number, v: number, w: number, h: number, shade: Shade): { x: number; top: number; bottom: number } {
  let top = Infinity, bottom = -Infinity;
  for (let i = 0; i < w; i++) {
    const x = Math.round(wall.from.x) + u + i;
    const foot = wallFoot(wall.from, wall.dir, x);
    for (let k = 0; k < h; k++) {
      const y = foot - v - k;
      const c = shade(x, y);
      if (c < 0) continue;
      r.put(x, y, c);
      top = Math.min(top, y);
      bottom = Math.max(bottom, y);
    }
  }
  return { x: Math.round(wall.from.x) + u, top, bottom };
}

/** Pane size: PANE_W × PANE_H, inside a frame of one pixel. */
const PANE_W = 3;
const PANE_H = 5;

interface WindowLook {
  /** Pane height (rows). */
  tall?: number;
  /** Which wall: the lit one gets a bright sill, the dark one a dark one. */
  lit: boolean;
  shutters?: boolean;
  /** A round head: the frame's top corners cut. */
  arched?: boolean;
}

/** A window: a lintel, an ink frame, a dark (or, once lit, warm) pane, a sill; shutters if asked. */
function window(r: Raster, wall: Wall, u: number, v: number, owner: string, out: PaintedWindow[], look: WindowLook): void {
  const tall = look.tall ?? PANE_H;
  // The lintel: a stone over the frame.
  onWall(r, wall, u - 1, v + tall + 1, PANE_W + 2, 1, (x, y) => (look.lit ? (dithered(x, y, 0.5) ? PAPER : INK) : INK));
  onWall(r, wall, u - 1, v - 1, PANE_W + 2, tall + 2, () => INK);
  const pane = onWall(r, wall, u, v, PANE_W, tall, (x, y) => {
    if (!look.arched) return PANE;
    // The arch: the top row's ends belong to the frame.
    const top = wallFoot(wall.from, wall.dir, x) - v - (tall - 1);
    return y === top && x !== Math.round(wall.from.x) + u + 1 ? INK : PANE;
  });
  // The sill: one pixel wider than the frame each side, bright on the lit wall.
  onWall(r, wall, u - 2, v - 2, PANE_W + 4, 1, () => (look.lit ? PAPER : INK));
  if (look.lit) onWall(r, wall, u - 2, v - 3, PANE_W + 4, 1, (x, y) => (dithered(x, y, 0.5) ? INK : -1));
  if (look.shutters) {
    // Two boards either side, slatted.
    const slats: Shade = (_x, y) => (mod(y, 2) === 0 ? INK : look.lit ? PAPER : INK);
    onWall(r, wall, u - 3, v - 1, 2, tall + 2, slats);
    onWall(r, wall, u + PANE_W + 1, v - 1, 2, tall + 2, slats);
  }
  out.push({ x: pane.x, y: pane.top, width: PANE_W, height: pane.bottom - pane.top + 1, owner });
}

/** A door: frame, leaf (boards, a knob), a round head when `arched`, a step at its foot. */
function door(r: Raster, wall: Wall, u: number, width: number, height: number, lit: boolean, arched = false): void {
  onWall(r, wall, u - 1, 0, width + 2, height + 1, () => INK);
  onWall(r, wall, u, 0, width, height, (x, y) => {
    const i = x - (Math.round(wall.from.x) + u);
    const top = wallFoot(wall.from, wall.dir, x) - (height - 1);
    if (arched && y === top && (i === 0 || i === width - 1)) return INK;
    if (i === width - 2 && y === top + Math.round(height / 2)) return INK; // the knob
    return mod(i, 2) === 1 && width > 3 ? (lit ? INK : PAPER) : PAPER;
  });
  // The step: a slab in front, bright on the lit side.
  onWall(r, wall, u - 2, -1, width + 4, 1, () => (lit ? PAPER : INK));
}

/** Window columns along a wall: evenly spread, clear of the corners. */
function columns(width: number, count: number): number[] {
  if (count <= 0) return [];
  const step = (width - 4) / count;
  return Array.from({ length: count }, (_, i) => Math.round(2 + step * (i + 0.5) - PANE_W / 2));
}

/** A house's roof rise, in world px. */
export const riseOf = (lot: Lot) => (lot.variant === "shed" ? 5 : lot.variant === "chapel" ? 16 : Math.round((lot.ridge === "a" ? lot.b : lot.a) * 0.5));

/** How far over its walls a house goes: its roof, and a chimney, a bell cote or a finial (world px). */
export const topOf = (lot: Lot) => (lot.variant === "tower" ? 28 : riseOf(lot) + (lot.variant === "shed" ? 0 : lot.variant === "chapel" ? 15 : 11));

/** The parts of a house turned away from the lighthouse, which stands out along +a: what faces +b. */
export function houseFacesAway(lot: Lot): Mask[] {
  const f = frontCorner(lot);
  const z = Math.max(0, terrainAt(Math.round(f.x + (lot.b - lot.a) / 2), Math.round(f.y - (lot.a + lot.b) / 4)).z);
  const c = corners({ x: lot.x, y: lot.y, z, a: lot.a, b: lot.b, h: lot.height });
  const away = [polygon(leftWall(c))];
  if (lot.variant === "tower") return away;
  const roof = gableRoof(c, lot.ridge, riseOf(lot), 2);
  away.push(polygon(roof.facing === "b" ? roof.front : roof.gable));
  return away;
}

export function paintHouse(r: Raster, lot: Lot, z: number, windows: PaintedWindow[]): void {
  const c = corners({ x: lot.x, y: lot.y, z, a: lot.a, b: lot.b, h: lot.height });
  r.depthAt = frontCorner(lot).y + 0.25;
  const pick = hash2(lot.x, lot.y, 73);
  const wall: WallStyle = lot.variant === "tower" || lot.variant === "chapel" ? "stone" : lot.variant === "shed" ? "boards" : pick < 0.45 ? "plaster" : pick < 0.8 ? "wash" : "stone";
  const roofStyle: RoofStyle = (["stripes", "bright", "scales"] as const)[Math.floor(hash2(lot.x, lot.y, 79) * 3)];
  const shutters = wall !== "stone" && wall !== "boards" && hash2(lot.x, lot.y, 71) < 0.55;

  if (lot.variant === "tower") return paintTower(r, lot, c, wall, windows);

  const rise = riseOf(lot);
  const roof = gableRoof(c, lot.ridge, rise, 2);

  r.fill(polygon(roof.back), () => PAPER);
  const left = polygon(leftWall(c)), right = polygon(rightWall(c));
  r.fill(right, shadowWall(wall));
  r.fill(left, litWall(wall));
  const gable = polygon(roof.gable);
  r.fill(gable, roof.facing === "b" ? shadowWall(wall) : litWall(wall));

  const L = wallOf(c, "left"), R = wallOf(c, "right");
  // The plinth along the lit wall's foot, and the eaves' shadow along its top.
  if (wall !== "boards") onWall(r, L, 0, 0, L.width, 2, (x, y) => (mod(y, 2) === 0 ? INK : dithered(x, y, 0.12) ? INK : PAPER));
  onWall(r, L, 0, lot.height - 2, L.width, 2, (x, y) => (dithered(x, y, 0.12) ? INK : PAPER));
  if (wall === "stone") {
    // Quoins at the front corner: blocks alternately long and short on the lit wall.
    for (let v = 2; v < lot.height - 3; v += 4) onWall(r, L, L.width - (mod(v, 8) === 2 ? 4 : 2), v, mod(v, 8) === 2 ? 4 : 2, 3, () => INK);
  }

  // Windows and the door: floors every 9 rows; the door on the wall facing the street (+a) or the lit one.
  const floors = Math.max(1, Math.floor((lot.height - 5) / 9));
  const leftCols = columns(L.width, Math.max(1, Math.floor((L.width - 4) / 7)));
  const rightCols = columns(R.width, Math.max(1, Math.floor((R.width - 4) / 7)));
  const doorWall = lot.variant === "chapel" ? L : R;
  const doorCols = doorWall === L ? leftCols : rightCols;
  const doorAt = lot.variant === "shed" ? Math.max(2, Math.round(doorWall.width / 2) - 5) : doorCols[Math.floor(doorCols.length / 2)];
  const chapel = lot.variant === "chapel";
  for (let f = 0; f < floors; f++) {
    const v = 4 + f * 9;
    for (const u of leftCols) {
      if (f === 0 && doorWall === L && u === doorAt) continue;
      window(r, L, u, v, lot.id, windows, { lit: true, shutters, tall: chapel ? 10 : PANE_H, arched: chapel });
      if (lot.variant === "tall" && f === 1) balcony(r, L, u, v);
      if (lot.variant === "cottage" && f === 0) flowers(r, L, u, v);
    }
    for (const u of rightCols) if (!(f === 0 && doorWall === R && u === doorAt)) window(r, R, u, v, lot.id, windows, { lit: false, shutters });
    if (chapel) break;
  }
  if (lot.variant === "shed") {
    door(r, doorWall, doorAt, 9, Math.min(8, lot.height - 3), doorWall === L);
    window(r, L, Math.round(L.width / 2) - 1, 5, lot.id, windows, { lit: true, tall: 3 });
  } else door(r, doorWall, doorAt, chapel ? 5 : 3, chapel ? 10 : 8, doorWall === L, chapel);

  r.outline(right, INK, "lrb");
  r.outline(left, INK, "lb");
  r.outline(gable, INK, roof.facing === "b" ? "r" : "l");
  if (chapel) roseWindow(r, roof.gable);

  const front = polygon(roof.front);
  r.fill(front, roofShade(roof.facing, roof.facing === "b", roofStyle));
  r.outline(front, INK);
  const [r0, r1] = roof.ridge;
  r.line(Math.round(r0.x), Math.round(r0.y), Math.round(r1.x), Math.round(r1.y), INK);
  // Ridge tiles: a bump every few pixels along the ridge.
  const steps = Math.max(1, Math.round(Math.abs(r1.x - r0.x) / 4));
  for (let k = 1; k < steps; k++) r.put(Math.round(r0.x + ((r1.x - r0.x) * k) / steps), Math.round(r0.y + ((r1.y - r0.y) * k) / steps) - 1, INK);

  if (chapel) belfry(r, r1);
  else if (lot.variant !== "shed" && hash2(lot.x, lot.y, 83) < 0.75) chimney(r, roof.ridge, hash2(lot.x, lot.y, 89));
}

/** A balcony under a lit window: a slab and a railing across the window's foot. */
function balcony(r: Raster, wall: Wall, u: number, v: number): void {
  onWall(r, wall, u - 3, v - 3, PANE_W + 6, 1, () => INK);
  onWall(r, wall, u - 3, v - 2, PANE_W + 6, 1, () => PAPER);
  onWall(r, wall, u - 3, v + 1, PANE_W + 6, 1, () => INK);
  onWall(r, wall, u - 3, v - 1, PANE_W + 6, 2, (x) => (mod(x, 2) === 0 ? INK : -1));
}

/** A flower box under a lit window: the box, and flowers in it. */
function flowers(r: Raster, wall: Wall, u: number, v: number): void {
  onWall(r, wall, u - 1, v - 3, PANE_W + 2, 1, () => INK);
  onWall(r, wall, u - 1, v - 2, PANE_W + 2, 1, (x) => (mod(x, 2) === 0 ? INK : PAPER));
}

/** The chapel's rose window: a small round window with spokes, high in its lit gable. */
function roseWindow(r: Raster, gable: Point[]): void {
  const cx = Math.round((gable[0].x + gable[1].x) / 2), cy = Math.round((gable[0].y + gable[1].y) / 2 + (gable[2].y - (gable[0].y + gable[1].y) / 2) * 0.45);
  for (let j = -3; j <= 3; j++) {
    for (let i = -3; i <= 3; i++) {
      const d = Math.hypot(i, j);
      if (d > 3.4) continue;
      r.put(cx + i, cy + j, d > 2.4 || i === 0 || j === 0 || d < 0.5 ? INK : OPEN);
    }
  }
}

function chimney(r: Raster, ridge: [Point, Point], along: number): void {
  const t = 0.2 + along * 0.6;
  const x = Math.round(ridge[0].x + (ridge[1].x - ridge[0].x) * t);
  const y = Math.round(ridge[0].y + (ridge[1].y - ridge[0].y) * t);
  // A stack of brick: the lit left half in courses, the right half dark; a capping slab; the flue.
  r.rect(x - 2, y - 8, 6, 9, (i, j) => {
    if (i === x - 2 || i === x + 3) return INK;
    if (i <= x) return mod(j, 3) === 0 ? PAPER : dithered(i, j, 0.62) ? INK : PAPER;
    return mod(j, 3) === 0 && dithered(i, j, 0.5) ? INK : PAPER;
  });
  r.rect(x - 3, y - 10, 8, 2, (_i, j) => (j === y - 10 ? INK : PAPER));
  r.rect(x - 3, y - 9, 8, 1, () => INK);
  r.rect(x - 1, y - 11, 4, 1, () => INK);
}

/** The chapel's bell cote: a small open arch with its bell on the gable's peak. */
function belfry(r: Raster, apex: Point): void {
  const x = Math.round(apex.x), y = Math.round(apex.y);
  r.rect(x - 6, y - 15, 13, 16, (i, j) => {
    const dx = i - x, dy = j - (y - 15);
    if (dy === 0) return dx === 0 ? INK : -1; // the cross's head
    if (dy === 1) return Math.abs(dx) <= 1 ? INK : -1;
    if (dy === 2) return dx === 0 ? INK : -1;
    if (dy === 3) return Math.abs(dx) <= 2 ? INK : -1;
    if (dy === 4) return Math.abs(dx) <= 5 ? INK : -1;
    if (dy === 5) return INK;
    if (Math.abs(dx) >= 5) return Math.abs(dx) === 6 ? INK : dithered(i, j, 0.5) ? INK : PAPER;
    if (dy === 6) return Math.abs(dx) >= 3 ? INK : OPEN;
    if (dy === 7 && Math.abs(dx) === 4) return INK;
    // The bell: a dark dome with a bright lip.
    if (dy >= 7 && dy <= 10 && Math.abs(dx) <= (dy - 6)) return dy === 10 ? OPEN : dx < 0 ? HUNG : dithered(i, j, 0.5) ? HUNG : OPEN;
    return dy > 11 ? INK : OPEN;
  });
}

/** A square bell tower: tall stone walls, slit windows, a clock, an open belfry and a pyramid roof. */
function paintTower(r: Raster, lot: Lot, c: BoxCorners, wall: WallStyle, windows: PaintedWindow[]): void {
  const left = polygon(leftWall(c)), right = polygon(rightWall(c));
  r.fill(right, shadowWall(wall));
  r.fill(left, litWall(wall));
  const L = wallOf(c, "left"), R = wallOf(c, "right");
  onWall(r, L, 0, 0, L.width, 3, (x, y) => (mod(y, 3) === 0 ? INK : dithered(x, y, 0.12) ? INK : PAPER));
  window(r, L, Math.round(L.width / 2) - 1, 6, lot.id, windows, { lit: true, tall: 6, arched: true });
  window(r, R, Math.round(R.width / 2) - 1, 16, lot.id, windows, { lit: false, tall: 6, arched: true });
  // The clock on the lit wall, under the belfry.
  const clock = { u: Math.round(L.width / 2), v: lot.height - 17 };
  onWall(r, L, clock.u - 3, clock.v - 3, 7, 7, (x, y) => {
    const i = x - (Math.round(L.from.x) + clock.u), j = y - (wallFoot(L.from, L.dir, x) - clock.v);
    const d = Math.hypot(i, j);
    if (d > 3.5) return -1;
    if (d > 2.5) return INK;
    if ((i === 0 && j >= -2 && j <= 0) || (j === 0 && i >= 0 && i <= 1)) return INK;
    return PAPER;
  });
  // The belfry: an arched opening near the top of each wall, a bell in the lit one, a cornice above.
  onWall(r, L, 3, lot.height - 10, L.width - 6, 7, (x, y) => (y === wallFoot(L.from, L.dir, x) - (lot.height - 4) && (x === Math.round(L.from.x) + 3 || x === Math.round(L.from.x) + L.width - 4) ? INK : OPEN));
  onWall(r, R, 3, lot.height - 10, R.width - 6, 7, () => OPEN);
  onWall(r, L, Math.round(L.width / 2) - 2, lot.height - 8, 4, 4, (x, y) => {
    const i = x - (Math.round(L.from.x) + Math.round(L.width / 2) - 2), k = wallFoot(L.from, L.dir, x) - (lot.height - 8) - y;
    if (k === 3) return i === 1 || i === 2 ? HUNG : -1;
    if (k === 0) return HUNG;
    return i === 0 ? HUNG : dithered(x, y, 0.5) ? HUNG : OPEN;
  });
  onWall(r, L, 0, lot.height - 2, L.width, 2, (_x, y) => (mod(y, 2) === 0 ? INK : PAPER));
  onWall(r, R, 0, lot.height - 2, R.width, 2, () => INK);
  r.outline(right, INK, "lrb");
  r.outline(left, INK, "lb");
  const apex = { x: (c.leftTop.x + c.rightTop.x) / 2, y: (c.backTop.y + c.frontTop.y) / 2 - 21 };
  const faceL = polygon([c.leftTop, c.frontTop, apex]);
  const faceR = polygon([c.frontTop, c.rightTop, apex]);
  r.fill(faceL, roofShade("b", true, "stripes"));
  r.fill(faceR, roofShade("a", false, "stripes"));
  r.outline(faceL, INK);
  r.outline(faceR, INK, "rb");
  // The finial: a rod and a weather vane.
  const ax = Math.round(apex.x), ay = Math.round(apex.y);
  for (let k = 1; k <= 5; k++) r.put(ax, ay - k, INK);
  r.put(ax - 1, ay - 4, INK);
  r.put(ax + 1, ay - 4, INK);
  r.put(ax + 1, ay - 6, INK);
  r.put(ax + 2, ay - 6, INK);
  r.put(ax + 2, ay - 7, INK);
}
