// The story's symbols as luminance fields (pure functions, no Canvas): the build draws its reference
// grid with them and the client draws every frame. Each primitive is shaded as a solid lit from the
// upper left, so the dithering carries volume as well as outline, and the primitives are painted back to
// front. A symbol lays itself out in the frame it is given (the whole box, in proportion: it never
// stretches) and knows the size of a cell, so no stroke is ever thinner than about a cell and a half:
// on a phone's coarse grid a cord is still a line, not a few loose letters.
import type { ManifestId } from "../../../contents/manifest.config";

/**
 * The box the symbol is drawn in, in units of its shorter side (so one of w, h is 1), and the size of
 * one cell in the same units: `cw` across, `ch` down.
 */
export interface Frame {
  w: number;
  h: number;
  cw: number;
  ch: number;
}

/** Luminance 0..1 at a point of the frame (x 0..w across, y 0..h down), at time t (s). */
export type Shape = (x: number, y: number, t: number, frame: Frame) => number;

// --- Light and paint --------------------------------------------------------------------------------

const LIGHT = normalize(-0.5, -0.6, 0.62);
/** High on purpose: a dithered body must stay mostly lit to read as one; shading only modulates it. */
const AMBIENT = 0.56;
/** The thinnest stroke, as a distance in cells from its axis at which a cell is still half covered. */
const MIN_REACH = 1;

function normalize(x: number, y: number, z: number): [number, number, number] {
  const length = Math.hypot(x, y, z);
  return [x / length, y / length, z / length];
}

/**
 * The drawing state of the current point: the luminance painted so far, and the scale of a cell in the
 * symbol's own units (set by `begin`). `turned` is true when the symbol is laid out a quarter turn round
 * (its own x runs down the frame), so cells and light are turned with it.
 */
let paint = 0;
let cellW = 0.01;
let cellH = 0.02;
let soft = 0.004;
let turned = false;

function begin(frame: Frame, scale: number, quarter: boolean): void {
  cellW = frame.cw / scale;
  cellH = frame.ch / scale;
  soft = 0.5 * cellW;
  turned = quarter;
}

/** Lambert for a unit normal in the symbol's units, scaled by the material's tone. */
function shade(nx: number, ny: number, nz: number, tone: number): number {
  // A quarter turn: the symbol's x runs down the frame, its y runs right to left.
  const [fx, fy] = turned ? [-ny, nx] : [nx, ny];
  const diffuse = Math.max(0, fx * LIGHT[0] + fy * LIGHT[1] + nz * LIGHT[2]);
  return Math.min(1, tone * (AMBIENT + (1 - AMBIENT) * diffuse));
}

const clamp01 = (value: number) => (value <= 0 ? 0 : value >= 1 ? 1 : value);
/** Coverage of a signed distance (negative inside), antialiased over about a cell. */
const cover = (distance: number) => clamp01(0.5 - distance / (2 * soft));
/** Coverage of a stroke at its thinnest: by the distance from its axis counted in cells. */
function coverCells(vx: number, vy: number): number {
  const [across, down] = turned ? [vy, vx] : [vx, vy];
  return clamp01(MIN_REACH + 0.5 - Math.hypot(across / cellW, down / cellH));
}

const over = (coverage: number, value: number) => (paint += (value - paint) * coverage);

/**
 * A tube from a to b, radius ra to rb, shaded as a cylinder with round ends. Where it is thinner than a
 * cell or so it is drawn at the thinnest stroke, flat and bright (shaded, its dark side would dither away).
 * A solid tube is flat at any width: a bright line, like an ink stroke.
 */
function tube(x: number, y: number, ax: number, ay: number, bx: number, by: number, ra: number, rb: number, tone: number, solid = false): void {
  const dx = bx - ax, dy = by - ay;
  const along = clamp01(((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1));
  const vx = x - (ax + dx * along), vy = y - (ay + dy * along);
  const r = ra + (rb - ra) * along;
  const distance = Math.hypot(vx, vy);
  const coverage = Math.max(cover(distance - r), coverCells(vx, vy));
  if (coverage <= 0) return;
  const flat = solid ? 1 : clamp01((2.5 * cellW - r) / (1.5 * cellW));
  let value = tone;
  if (flat < 1) {
    const q = Math.min(1, distance / r);
    const scale = distance > 0 ? q / distance : 0;
    value = shade(vx * scale, vy * scale, Math.sqrt(1 - q * q), tone) * (1 - flat) + tone * flat;
  }
  over(coverage, value);
}

/** A ball (never smaller than the thinnest stroke). */
function ball(x: number, y: number, cx: number, cy: number, r: number, tone: number): void {
  const vx = x - cx, vy = y - cy;
  const distance = Math.hypot(vx, vy);
  const coverage = Math.max(cover(distance - r), coverCells(vx, vy));
  if (coverage <= 0) return;
  const q = Math.min(1, distance / r);
  const scale = distance > 0 ? q / distance : 0;
  over(coverage, shade(vx * scale, vy * scale, Math.sqrt(1 - q * q), tone));
}

/** A soft glow: a gaussian of the distance, added as light. */
function glow(x: number, y: number, cx: number, cy: number, sigma: number, strength: number): void {
  const d2 = (x - cx) ** 2 + (y - cy) ** 2;
  if (d2 > 9 * sigma * sigma) return;
  paint = Math.max(paint, strength * Math.exp(-d2 / (sigma * sigma)));
}

/** A layout cached per frame (the client asks for the same frame every tick). */
function perFrame<T>(make: (frame: Frame) => T): (frame: Frame) => T {
  let key = "";
  let value: T;
  return (frame) => {
    const next = `${frame.w.toFixed(4)} ${frame.h.toFixed(4)} ${frame.cw.toFixed(6)} ${frame.ch.toFixed(6)}`;
    if (next !== key) {
      key = next;
      value = make(frame);
    }
    return value;
  };
}

// --- AI: a balance -----------------------------------------------------------------------------------
// Its own units: the pivot at (0, 0), y down. A wide beam with two pans on cords, a column on a cone and
// a plinth. A tall box gives the column and the cords more length; nothing else changes shape.

const ARM = 0.5;
const PAN = { rx: 0.17, ry: 0.1, rim: 0.024 };
const NEEDLE = 0.1;
const CONE = { h: 0.13, top: 0.035, bottom: 0.15 };
const PLINTH = { h: 0.055, half: 0.23 };
/** The column (pivot to cone) and the cords' drop (beam to rim) at their shortest. */
const COLUMN = 0.42;
const DROP = 0.3;
/** The balance's extent at its shortest: above the pivot, and across. */
const ABOVE = NEEDLE + 0.03;
const BALANCE_WIDTH = 2 * (ARM + PAN.rx + 0.02);
/** ±0.05 rad, one swing in ~12 s. */
const TILT = 0.05;
const SWING = 12;

const balanceLayout = perFrame((frame) => {
  const room = { w: 0.92 * frame.w, h: 0.88 * frame.h };
  const shortest = ABOVE + COLUMN + CONE.h + PLINTH.h;
  const scale = Math.min(room.w / BALANCE_WIDTH, room.h / shortest);
  // Height to spare (a tall box): the column takes it, and the pans hang lower on longer cords.
  const grow = Math.min(room.h / scale - shortest, 1.6);
  const column = COLUMN + grow, drop = DROP + 0.7 * grow;
  const height = shortest + grow;
  return { scale, column, drop, x: frame.w / 2, y: (frame.h - height * scale) / 2 + ABOVE * scale };
});

/** A pan: a shallow bowl seen from the front (its lower half-ellipse) under a lit elliptical rim. */
function pan(x: number, y: number, cx: number, cy: number): void {
  const u = (x - cx) / PAN.rx;
  if (u < -1.2 || u > 1.2) return;
  const v = (y - cy) / PAN.ry;
  if (v > -0.5) {
    const q = Math.hypot(u, Math.max(0, v));
    const coverage = cover((q - 1) * PAN.ry) * (v < 0 ? 0 : 1);
    if (coverage > 0) {
      const nz = Math.sqrt(Math.max(0, 1 - q * q));
      over(coverage, shade(u * 0.6, Math.max(0, v) * 0.55, Math.max(0.4, nz), 1));
    }
  }
  // The rim: a thin flat ellipse on top (at least a stroke thick), its near edge catching the light.
  const w = (y - cy) / Math.max(PAN.rim, cellH * 0.9);
  const coverage = cover((Math.hypot(u, w) - 1) * PAN.rim);
  if (coverage > 0) over(coverage, w > 0 ? 1 : 0.7);
}

function balance(fx: number, fy: number, t: number, frame: Frame): number {
  const layout = balanceLayout(frame);
  begin(frame, layout.scale, false);
  paint = 0;
  const x = (fx - layout.x) / layout.scale, y = (fy - layout.y) / layout.scale;
  const { column, drop } = layout;
  const base = column + CONE.h;
  if (Math.abs(x) > BALANCE_WIDTH / 2 + 0.05 || y < -ABOVE - 0.05 || y > base + PLINTH.h + 0.05) return 0;
  const angle = TILT * Math.sin((2 * Math.PI * t) / SWING);
  const cos = Math.cos(angle), sin = Math.sin(angle);
  // The plinth: a slab, its top edge lit.
  const slab = Math.max(cover(Math.max(Math.abs(x) - PLINTH.half, Math.abs(y - base - PLINTH.h / 2) - PLINTH.h / 2)), 0);
  if (slab > 0) over(slab, y < base + Math.max(0.02, cellH) ? 1 : 0.62 + 0.3 * (1 - Math.abs(x) / PLINTH.half));
  // The foot: a cone from the column to the plinth.
  if (y > column - soft && y < base + soft) {
    const half = CONE.top + ((CONE.bottom - CONE.top) * (y - column)) / CONE.h;
    const u = x / half;
    const coverage = cover((Math.abs(u) - 1) * half) * cover(y - base) * cover(column - y);
    if (coverage > 0) over(coverage, shade(u * 0.92, -0.3, Math.sqrt(Math.max(0.05, 1 - u * u * 0.85)), 0.97));
  }
  // The column, the needle and the beam.
  tube(x, y, 0, 0.02, 0, column + 0.01, 0.03, 0.038, 0.97);
  tube(x, y, NEEDLE * sin, -NEEDLE * cos, 0, 0, 0.012, 0.018, 1);
  const ends = [-1, 1].map((side) => ({ x: side * ARM * cos, y: side * ARM * sin }));
  tube(x, y, ends[0].x, ends[0].y, ends[1].x, ends[1].y, 0.026, 0.026, 1);
  // Each pan hangs plumb from its end of the beam on three cords.
  for (const tip of ends) {
    if (Math.abs(x - tip.x) > PAN.rx + 0.05) continue;
    const cy = tip.y + drop;
    for (const spread of [-0.85, 0, 0.85]) tube(x, y, tip.x, tip.y, tip.x + spread * PAN.rx, cy, 0.006, 0.006, 1);
    ball(x, y, tip.x, tip.y, 0.026, 1);
    pan(x, y, tip.x, cy);
  }
  ball(x, y, 0, 0, 0.05, 1);
  return paint;
}

// --- Wetware: a neuron -------------------------------------------------------------------------------
// Its own units: the soma at (0, 0) and the axon leaving along +x. Branched dendrites all round the
// soma (none on the axon's side), the axon sheathed in myelin, and its terminals. Laid along the box's
// longer side: in a wide box the axon runs right, in a tall one it runs down; the axon takes the room.

const SOMA = 0.27;
/** Dendrite trees: angle from the axon, first branch length, radius, depth. */
const TREES: [angle: number, length: number, r: number, depth: number][] = [
  [Math.PI * 0.86, 0.3, 0.08, 3],
  [-Math.PI * 0.86, 0.3, 0.08, 3],
  [Math.PI * 0.56, 0.28, 0.075, 3],
  [-Math.PI * 0.56, 0.28, 0.075, 3],
  [Math.PI * 0.27, 0.22, 0.06, 2],
  [-Math.PI * 0.27, 0.22, 0.06, 2],
];
/** The neuron's reach behind the soma and to either side; the terminals' reach past the axon's end. */
const BEHIND = 1;
const SIDE = 0.95;
const TERMINALS = 0.24;
const AXON = { min: 0.75, max: 1.25 };
/** The impulse runs the axon in ~2.2 s; the soma breathes ±5% in ~4.5 s. */
const IMPULSE = 2.2;
const BREATH = 4.5;

/** A tapering tube: ax, ay, bx, by, ra, rb, tone. */
type Segment = readonly [number, number, number, number, number, number, number];

/** 0..1, stable: the branches' jitter. */
const jitter = (a: number, b: number) => {
  const n = Math.sin(a * 127.1 + b * 311.7) * 43758.5453;
  return n - Math.floor(n);
};

function dendrites(): Segment[] {
  const out: Segment[] = [];
  const grow = (x: number, y: number, angle: number, length: number, r: number, depth: number, seed: number) => {
    const x2 = x + Math.cos(angle) * length, y2 = y + Math.sin(angle) * length;
    const r2 = r * 0.58;
    out.push([x, y, x2, y2, r, r2, 1]);
    if (depth === 0) return;
    const k = jitter(seed, depth);
    grow(x2, y2, angle - 0.36 - k * 0.2, length * 0.74, r2, depth - 1, seed * 1.7 + 1);
    grow(x2, y2, angle + 0.32 + (1 - k) * 0.2, length * 0.72, r2, depth - 1, seed * 2.3 + 2);
  };
  TREES.forEach(([angle, length, r, depth], i) => grow(Math.cos(angle) * SOMA * 0.8, Math.sin(angle) * SOMA * 0.8, angle, length, r, depth, i * 3.1 + 1));
  return out;
}

const DENDRITES = dendrites();

const neuronLayout = perFrame((frame) => {
  const quarter = frame.h > frame.w;
  const along = 0.92 * Math.max(frame.w, frame.h), across = 0.94 * Math.min(frame.w, frame.h);
  let scale = across / (2 * SIDE);
  const fixed = BEHIND + SOMA + TERMINALS;
  if (along / scale < fixed + AXON.min) scale = along / (fixed + AXON.min);
  const length = Math.min(AXON.max, along / scale - fixed);
  // The axon: a gentle wave from the soma's edge, as a polyline with its length along it (0..1).
  const points: [number, number][] = [];
  for (let i = 0; i <= 48; i++) {
    const s = i / 48;
    points.push([SOMA * 0.85 + s * (length + SOMA * 0.15), 0.11 * Math.sin(Math.PI * 1.7 * s) * Math.min(1, s * 3)]);
  }
  const lengths = [0];
  for (let i = 1; i < points.length; i++) lengths.push(lengths[i - 1] + Math.hypot(points[i][0] - points[i - 1][0], points[i][1] - points[i - 1][1]));
  const at = lengths.map((l) => l / lengths[lengths.length - 1]);
  const segments: Segment[] = [...DENDRITES];
  for (let i = 1; i < points.length; i++) {
    // The hillock: wide at the soma, narrowing to the axon's calibre over its first stretch.
    const radius = (s: number) => 0.026 + 0.06 * Math.max(0, 1 - s / 0.12);
    segments.push([points[i - 1][0], points[i - 1][1], points[i][0], points[i][1], radius(at[i - 1]), radius(at[i]), 1]);
  }
  // The myelin sheath: beads about 0.28 long, short gaps (the nodes) between them.
  const beads = Math.max(2, Math.round((length - 0.2) / 0.3));
  const from = 0.17, to = 0.88, pitch = (to - from) / beads;
  for (let b = 0; b < beads; b++) {
    const [s0, s1] = [from + b * pitch, from + (b + 1) * pitch - 0.42 * pitch];
    for (let i = 1; i < points.length; i++) {
      if (at[i] <= s0 || at[i - 1] >= s1) continue;
      segments.push([points[i - 1][0], points[i - 1][1], points[i][0], points[i][1], 0.075, 0.075, 1]);
    }
  }
  // The terminals: three short branches fanning out, a bouton at each end.
  const end = points[points.length - 1];
  const boutons = [-0.5, 0, 0.5].map((spread) => [end[0] + Math.cos(spread) * 0.18, end[1] + Math.sin(spread) * 0.18] as const);
  for (const [bx, by] of boutons) segments.push([end[0], end[1], bx, by, 0.026, 0.018, 1]);
  // Buckets over the neuron's extent: each lists, in paint order, the segments that may cover it.
  const box = { x0: -BEHIND - 0.1, x1: end[0] + TERMINALS + 0.1, y0: -SIDE - 0.1, y1: SIDE + 0.1 };
  const n = 48;
  const bucket = (value: number, from: number, to: number) => Math.floor(((value - from) / (to - from)) * n);
  const pad = 1.5 * Math.max(frame.cw, frame.ch) / scale;
  const grid: number[][] = Array.from({ length: n * n }, () => []);
  segments.forEach(([ax, ay, bx, by, ra, rb], index) => {
    const r = Math.max(ra, rb) + pad;
    const [gx0, gx1] = [bucket(Math.min(ax, bx) - r, box.x0, box.x1), bucket(Math.max(ax, bx) + r, box.x0, box.x1)];
    const [gy0, gy1] = [bucket(Math.min(ay, by) - r, box.y0, box.y1), bucket(Math.max(ay, by) + r, box.y0, box.y1)];
    for (let gy = Math.max(0, gy0); gy <= Math.min(n - 1, gy1); gy++) {
      for (let gx = Math.max(0, gx0); gx <= Math.min(n - 1, gx1); gx++) grid[gy * n + gx].push(index);
    }
  });
  // Centred: the soma sits back from the middle by half the neuron's length past it.
  const middle = (end[0] + TERMINALS - BEHIND) / 2;
  const cx = frame.w / 2, cy = frame.h / 2;
  const origin = quarter ? { x: cx, y: cy - middle * scale } : { x: cx - middle * scale, y: cy };
  return { scale, quarter, origin, points, at, boutons, segments, grid, box, n, bucket };
});

/** The point on the axon at share s of its length. */
function axonAt(points: [number, number][], at: number[], s: number): [number, number] {
  let i = 1;
  while (i < at.length - 1 && at[i] < s) i++;
  const f = (s - at[i - 1]) / (at[i] - at[i - 1] || 1);
  return [points[i - 1][0] + (points[i][0] - points[i - 1][0]) * f, points[i - 1][1] + (points[i][1] - points[i - 1][1]) * f];
}

function neuron(fx: number, fy: number, t: number, frame: Frame): number {
  const layout = neuronLayout(frame);
  begin(frame, layout.scale, layout.quarter);
  paint = 0;
  // Into the neuron's units: a quarter turn in a tall box (its x runs down the frame).
  const dx = (fx - layout.origin.x) / layout.scale, dy = (fy - layout.origin.y) / layout.scale;
  const [x, y] = layout.quarter ? [dy, -dx] : [dx, dy];
  const { box, n, bucket } = layout;
  if (x < box.x0 || x >= box.x1 || y < box.y0 || y >= box.y1) return 0;
  for (const index of layout.grid[bucket(y, box.y0, box.y1) * n + bucket(x, box.x0, box.x1)]) {
    const [ax, ay, bx, by, ra, rb, tone] = layout.segments[index];
    tube(x, y, ax, ay, bx, by, ra, rb, tone, true);
  }
  // The impulse: a spark running down the axon (a still frame shows it on its way), then the
  // terminals answer as it arrives.
  const phase = (t / IMPULSE + 0.45) % 1;
  const travel = phase / 0.85;
  if (travel <= 1) {
    const [px, py] = axonAt(layout.points, layout.at, travel);
    glow(x, y, px, py, 0.075, 1);
  }
  const arrival = Math.exp(-(((phase - 0.88) / 0.06) ** 2));
  for (const [bx, by] of layout.boutons) {
    ball(x, y, bx, by, 0.05, 0.8 + 0.2 * arrival);
    if (arrival > 0.05) glow(x, y, bx, by, 0.05, arrival);
  }
  // The soma: a bright, breathing body over the roots of its branches, the densest part of the picture;
  // a smaller, dimmer nucleus in it and a bright nucleolus.
  const r = SOMA * (1 + 0.05 * Math.sin((2 * Math.PI * t) / BREATH));
  const body = cover(Math.hypot(x, y) - r);
  if (body > 0) over(body, 1);
  const nucleus = cover(Math.hypot(x + 0.02, y + 0.02) - r * 0.3);
  if (nucleus > 0) over(nucleus, 0.7);
  const nucleolus = cover(Math.hypot(x + 0.03, y + 0.03) - Math.max(r * 0.13, 0.6 * cellW));
  if (nucleolus > 0) over(nucleolus, 1);
  return paint;
}

export const SHAPES: Record<ManifestId, Shape> = { ai: balance, wetware: neuron };
