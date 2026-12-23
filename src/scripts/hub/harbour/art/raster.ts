// The painters' surface: an indexed 1-bit picture (paper, ink, warm light, or clear where the sea and
// sky show through) with a depth per pixel, so a thing in front always wins whatever the order it is
// painted in. Shapes are filled by pixel centres: an edge with a slope of exactly 1/2 between whole-pixel
// corners comes out as the clean 2-pixel staircase of iso pixel art, and two shapes sharing an edge
// never overlap or leave a gap. Pure: no DOM.

import type { Point } from "../iso";
import { dithered } from "../dither";

/** Colour indices. */
export const CLEAR = 0;
export const PAPER = 1;
export const INK = 2;
export const WARM = 3;
/** A window pane, while painting: dark in the base picture, warm in the lit one (paint-world.ts). */
export const PANE = 4;
/**
 * Fixed tones, for the woods (trees.ts, terrain.ts): LIGHT is the lighter of the theme's two colours and
 * DARK the darker, whichever theme is on (layers.ts). With PAPER and INK they let one picture differ by
 * theme: a pixel can be ink in the dark theme and paper in the light one, or the other way round.
 */
export const LIGHT = 5;
export const DARK = 6;
/**
 * While painting only: an opening with no pane where a light can stand (a belfry's arch), and what hangs
 * dark in it (the bell). PAPER and INK in the picture; paint-world.ts notes where they are (openings).
 */
export const OPEN = 16;
export const HUNG = 17;
/** Added to a pixel the lighthouse's lamp does not reach (lamplight.ts): its negative shows it as it is. */
export const SHADED = 8;
export type Colour = typeof CLEAR | typeof PAPER | typeof INK | typeof WARM | typeof PANE | typeof LIGHT | typeof DARK;

/** The index that is ink (or paper) in each theme as asked: `inkInDark` for the dark theme, `inkInLight` for the light. */
export function byTheme(inkInDark: boolean, inkInLight: boolean): number {
  if (inkInDark === inkInLight) return inkInDark ? INK : PAPER;
  // The dark theme's ink is its light colour; the light theme's ink is its dark one.
  return inkInDark ? LIGHT : DARK;
}

/** A pixel's colour from its position, or −1 to leave it as it is. */
export type Shade = (x: number, y: number) => number;

/** A filled shape: its bounding box and a 0/1 coverage mask. */
export interface Mask {
  x: number;
  y: number;
  width: number;
  height: number;
  bits: Uint8Array;
}

export const solid = (colour: number): Shade => () => colour;

/** Ink at a dither level over paper (or over nothing, when `paper` is −1). */
export const dither = (level: number, paper = PAPER, ink = INK): Shade => (x, y) => (dithered(x, y, level) ? ink : paper);

export class Raster {
  /** Pixels row by row, from the raster's own corner (`left`, `top` in the world). */
  readonly colour: Uint8Array;
  readonly depth: Float32Array;
  /** Depth of the pixels written now: larger is nearer the viewer. */
  depthAt = 0;

  /** A raster `width` × `height` whose corner is the world point (`left`, `top`): painters use world coordinates. */
  constructor(readonly width: number, readonly height: number, readonly left = 0, readonly top = 0) {
    this.colour = new Uint8Array(width * height);
    this.depth = new Float32Array(width * height).fill(-1e9);
  }

  get(x: number, y: number): number {
    x -= this.left;
    y -= this.top;
    if (x < 0 || y < 0 || x >= this.width || y >= this.height) return CLEAR;
    return this.colour[y * this.width + x];
  }

  depthOf(x: number, y: number): number {
    x -= this.left;
    y -= this.top;
    if (x < 0 || y < 0 || x >= this.width || y >= this.height) return -1e9;
    return this.depth[y * this.width + x];
  }

  /** Writes one pixel if nothing nearer is there. */
  put(x: number, y: number, colour: number): void {
    x -= this.left;
    y -= this.top;
    if (colour < 0 || x < 0 || y < 0 || x >= this.width || y >= this.height) return;
    const i = y * this.width + x;
    if (this.depthAt < this.depth[i]) return;
    this.colour[i] = colour;
    this.depth[i] = this.depthAt;
  }

  rect(x: number, y: number, width: number, height: number, shade: Shade): void {
    for (let j = y; j < y + height; j++) for (let i = x; i < x + width; i++) this.put(i, j, shade(i, j));
  }

  /** A line whose steps are even: a 2:1 slope from a whole pixel gives pairs of pixels. */
  line(x0: number, y0: number, x1: number, y1: number, colour: number): void {
    const dx = x1 - x0, dy = y1 - y0;
    if (Math.abs(dx) >= Math.abs(dy)) {
      const step = Math.sign(dx) || 1;
      for (let i = 0; i <= Math.abs(dx); i++) this.put(x0 + i * step, y0 + Math.trunc((i * dy) / (Math.abs(dx) || 1)), colour);
    } else {
      const step = Math.sign(dy) || 1;
      for (let i = 0; i <= Math.abs(dy); i++) this.put(x0 + Math.trunc((i * dx) / Math.abs(dy)), y0 + i * step, colour);
    }
  }

  fill(mask: Mask, shade: Shade): void {
    const { x, y, width, height, bits } = mask;
    for (let j = 0; j < height; j++) {
      for (let i = 0; i < width; i++) if (bits[j * width + i]) this.put(x + i, y + j, shade(x + i, y + j));
    }
  }

  /**
   * The shape's own edge pixels: those with an uncovered neighbour on a side named in `sides`
   * (t, b, l, r: above, below, left, right).
   */
  outline(mask: Mask, colour: number, sides = "tblr"): void {
    const { x, y, width, height, bits } = mask;
    const at = (i: number, j: number) => i >= 0 && j >= 0 && i < width && j < height && bits[j * width + i] === 1;
    const top = sides.includes("t"), bottom = sides.includes("b"), left = sides.includes("l"), right = sides.includes("r");
    for (let j = 0; j < height; j++) {
      for (let i = 0; i < width; i++) {
        if (!bits[j * width + i]) continue;
        if ((top && !at(i, j - 1)) || (bottom && !at(i, j + 1)) || (left && !at(i - 1, j)) || (right && !at(i + 1, j))) this.put(x + i, y + j, colour);
      }
    }
  }
}

/** The pixels whose centres lie inside a polygon (even-odd). */
export function polygon(points: readonly Point[]): Mask {
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (const p of points) {
    minX = Math.min(minX, p.x);
    minY = Math.min(minY, p.y);
    maxX = Math.max(maxX, p.x);
    maxY = Math.max(maxY, p.y);
  }
  const x0 = Math.floor(minX), y0 = Math.floor(minY);
  const width = Math.max(0, Math.ceil(maxX) - x0), height = Math.max(0, Math.ceil(maxY) - y0);
  const bits = new Uint8Array(width * height);
  const crossings: number[] = [];
  for (let j = 0; j < height; j++) {
    const yc = y0 + j + 0.5;
    crossings.length = 0;
    for (let k = 0; k < points.length; k++) {
      const p = points[k], q = points[(k + 1) % points.length];
      if ((p.y <= yc && q.y > yc) || (q.y <= yc && p.y > yc)) crossings.push(p.x + ((yc - p.y) / (q.y - p.y)) * (q.x - p.x));
    }
    crossings.sort((a, b) => a - b);
    for (let k = 0; k + 1 < crossings.length; k += 2) {
      const from = Math.ceil(crossings[k] - 0.5), to = Math.ceil(crossings[k + 1] - 0.5);
      for (let x = from; x < to; x++) bits[j * width + (x - x0)] = 1;
    }
  }
  return { x: x0, y: y0, width, height, bits };
}

/** The pixels inside an axis-aligned ellipse (centre and radii in pixels). */
export function ellipse(cx: number, cy: number, rx: number, ry: number): Mask {
  const x0 = Math.floor(cx - rx), y0 = Math.floor(cy - ry);
  const width = Math.ceil(cx + rx) - x0, height = Math.ceil(cy + ry) - y0;
  const bits = new Uint8Array(width * height);
  for (let j = 0; j < height; j++) {
    for (let i = 0; i < width; i++) {
      const dx = (x0 + i + 0.5 - cx) / rx, dy = (y0 + j + 0.5 - cy) / ry;
      if (dx * dx + dy * dy <= 1) bits[j * width + i] = 1;
    }
  }
  return { x: x0, y: y0, width, height, bits };
}

/** Whether a mask covers a pixel. */
export function covers(mask: Mask, x: number, y: number): boolean {
  const i = x - mask.x, j = y - mask.y;
  return i >= 0 && j >= 0 && i < mask.width && j < mask.height && mask.bits[j * mask.width + i] === 1;
}

/** Points moved by (dx, dy). */
export const shift = (points: readonly Point[], dx: number, dy: number): Point[] => points.map((p) => ({ x: p.x + dx, y: p.y + dy }));
