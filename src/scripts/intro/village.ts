// The harbour town as a drawing in characters, from the scene's own geometry (hub/harbour/world.ts): the
// horizon and the far shores, the lighthouse, the coast and the terraces' edges, every house with its roof
// and windows, the observatory, the woods tree by tree, the sky and the sea. Each thing is written by its
// own hand, in the order the town comes about; many hands at a time. Pure: a generator that pauses often,
// so that it shares the thread with the scene being painted.
import { corners, gableRoof, type BoxCorners } from "../hub/harbour/art/shapes";
import { riseOf } from "../hub/harbour/art/houses";
import { hash2 } from "../hub/harbour/art/noise";
import { treeSpots } from "../hub/harbour/art/paint-world";
import { coastHeights } from "../hub/harbour/art/sky";
import { HORIZON, ISLAND_BOX, LIGHTHOUSE, LOTS, MATERIAL, MOON, MOORINGS, OBSERVATORY, PIER, SEA_STACKS, STARS, WORLD, frontCorner, inTown, terrainAt, type Lot } from "../hub/harbour/world";
import type { Dot, Sheet } from "./sheet";

/** Depths behind everything on the ground (a ground point's depth is its world row). */
const FAR = { water: -3000, sky: -2900, coast: -2000 };

/** Draws the town on the sheet; hands start at `from` (ms) and are done by `from + 1500`. */
export function* sketchVillage(sheet: Sheet, from: number, pen: Dot): Generator<void, void, void> {
  // The horizon runs out both ways from above the pen.
  for (const way of [-1, 1] as const) {
    const edge = way < 0 ? sheet.left - 20 : sheet.left + (sheet.cols * sheet.cell.width) / sheet.scale + 20;
    sheet.line([{ x: pen.x, y: HORIZON - 1 }, { x: edge, y: HORIZON - 1 }], FAR.coast, sheet.hand(from, 380));
  }
  sketchLighthouse(sheet, LIGHTHOUSE, from + 60);
  yield;
  // On a narrow view (phones) the town is most of the picture, seen close, and its crowd of houses a jumble:
  // those with room to be read are drawn, simply, and the others come with the dots.
  const close = (sheet.cols * sheet.cell.width) / sheet.scale < 600;
  for (const lot of close ? apart() : LOTS) sketchHouse(sheet, lot, from, close);
  yield;
  sketchObservatory(sheet, from + 520);
  sketchHarbour(sheet, from + 480);
  yield;
  yield* sketchGround(sheet, from);
  yield* sketchWoods(sheet, from);
  sketchSky(sheet, from);
  yield;
  sketchSea(sheet, from);
}

/**
 * The lighthouse: its rock, the banded tower, the gallery, the lantern and the cap. On its own (page.ts) it
 * is drawn larger, with room for its windows, its door, the railing and the shadow on its right.
 */
export function sketchLighthouse(sheet: Sheet, at: { x: number; y: number; z: number }, from: number): void {
  const x = at.x, foot = at.y - at.z, depth = at.y + 5;
  const base = foot - 6, top = base - 69;
  const half = (y: number) => 10 - ((base - y) / 69) * 3;
  const tower = [{ x: x - 10, y: foot + 4 }, { x: x - 7, y: top }, { x: x + 7, y: top }, { x: x + 10, y: foot + 4 }];
  sheet.fill([{ x: x - 12, y: top - 7 }, { x: x + 12, y: top - 7 }, { x: x + 12, y: foot + 4 }, { x: x - 12, y: foot + 4 }], () => " ", depth, -1);
  // The bands, from the foot up, then the two sides over them.
  const bands = sheet.hand(from + 90, 330);
  for (let k = 4; k >= 0; k -= 2) {
    const low = base - k * 12, high = low - 12;
    sheet.fill([{ x: x - half(low), y: low }, { x: x + half(low), y: low }, { x: x + half(high), y: high }, { x: x - half(high), y: high }], () => "#", depth, bands);
  }
  sheet.line([tower[0], tower[1]], depth, sheet.hand(from, 300));
  sheet.line([tower[3], tower[2]], depth, sheet.hand(from + 40, 300));
  const crown = sheet.hand(from + 280, 150);
  sheet.line([{ x: x - 13, y: top }, { x: x + 13, y: top }], depth, crown);
  const lantern = top - 9, cap = top - 19;
  sheet.put(sheet.colOf(x - 7), sheet.rowOf(lantern), "[", depth, crown);
  for (let col = sheet.colOf(x - 7) + 1; col < sheet.colOf(x + 7); col++) sheet.put(col, sheet.rowOf(lantern), "o", depth, crown);
  sheet.put(sheet.colOf(x + 7), sheet.rowOf(lantern), "]", depth, crown);
  sheet.line([{ x: x - 8, y: cap + 4 }, { x: x, y: cap - 6 }, { x: x + 8, y: cap + 4 }], depth, crown);
  sheet.put(sheet.colOf(x), sheet.rowOf(cap - 9), "|", depth, crown);
  if (sheet.scale >= 2) {
    const details = sheet.hand(from + 330, 260);
    const shade = [{ x: x + 3, y: base }, { x: x + 9, y: base }, { x: x + 7, y: top }, { x: x + 3, y: top }];
    sheet.fill(shade, (_col, row) => (Math.floor((base - sheet.at(0, row).y) / 12) % 2 ? ":" : null), depth, details, true);
    for (const [v, dx] of [[20, -3], [38, 2], [55, -2]] as const) {
      sheet.put(sheet.colOf(x + dx), sheet.rowOf(base - v), "[", depth, details);
      sheet.put(sheet.colOf(x + dx) + 1, sheet.rowOf(base - v), "]", depth, details);
    }
    sheet.fill([{ x: x - 6, y: base - 9 }, { x: x, y: base - 9 }, { x: x, y: base + 3 }, { x: x - 6, y: base + 3 }], () => "|", depth, details);
    if (sheet.scale > 2) for (let col = sheet.colOf(x - 13); col <= sheet.colOf(x + 13); col++) sheet.put(col, sheet.rowOf(top) - 1, col % 2 ? "|" : "_", depth, crown);
    for (const side of [-1, 1]) sheet.line([{ x: x + side * 7, y: top - 3 }, { x: x + side * 7, y: top - 15 }], depth, crown);
    sheet.line([{ x: x - 9, y: top - 15 }, { x: x + 9, y: top - 15 }], depth, crown);
    const rock = sheet.hand(from + 60, 300);
    sheet.line([{ x: x - 40, y: at.y + 8 }, { x: x - 30, y: at.y - 2 }, { x: x - 18, y: foot + 6 }], depth + 1, rock);
    sheet.line([{ x: x + 38, y: at.y + 8 }, { x: x + 27, y: at.y - 4 }, { x: x + 18, y: foot + 6 }], depth + 1, rock);
    sheet.fill([{ x: x - 38, y: at.y + 9 }, { x: x - 18, y: foot + 9 }, { x: x + 18, y: foot + 9 }, { x: x + 36, y: at.y + 9 }], (col, row) => (hash2(col, row, 12) < 0.4 ? (hash2(col, row, 13) < 0.5 ? "^" : ":") : " "), depth, rock);
  }
  sheet.line([{ x: x - 16, y: foot + 5 }, { x: x - 8, y: foot + 9 }, { x: x + 8, y: foot + 9 }, { x: x + 16, y: foot + 5 }], depth + 1, sheet.hand(from, 200));
}

const centre = (lot: Lot): Dot => {
  const f = frontCorner(lot);
  return { x: f.x + (lot.b - lot.a) / 2, y: f.y - (lot.a + lot.b) / 4 };
};

/** Houses that hardly cover one another: the tower and the chapel, then the others from the quay up. */
function apart(): Lot[] {
  const box = (lot: Lot) => {
    const c = centre(lot), foot = frontCorner(lot).y - Math.max(0, terrainAt(Math.round(c.x), Math.round(c.y)).z);
    return { left: lot.x - lot.b, right: lot.x + lot.a, top: foot - lot.height - 26, foot };
  };
  const special = (lot: Lot) => (lot.variant === "tower" || lot.variant === "chapel" ? 1 : 0);
  const kept: Lot[] = [];
  for (const lot of [...LOTS].sort((p, q) => special(q) - special(p) || frontCorner(q).y - frontCorner(p).y)) {
    const a = box(lot);
    const clear = kept.every((other) => {
      const b = box(other), across = Math.min(a.right, b.right) - Math.max(a.left, b.left), down = Math.min(a.foot, b.foot) - Math.max(a.top, b.top);
      return across < 4 || down < 10;
    });
    if (clear) kept.push(lot);
  }
  return kept;
}

function sketchHouse(sheet: Sheet, lot: Lot, from: number, plain: boolean): void {
  const c0 = centre(lot);
  const z = Math.max(0, terrainAt(Math.round(c0.x), Math.round(c0.y)).z);
  const c = corners({ x: lot.x, y: lot.y, z, a: lot.a, b: lot.b, h: lot.height });
  const depth = frontCorner(lot).y + 0.25;
  // The houses go up from the quay, each at its own time.
  const start = from + 330 + hash2(lot.x, lot.y, 3) * 380;
  const walls = sheet.hand(start, 240), roofs = sheet.hand(start + 110, 260), panes = sheet.hand(start + 260, 160);
  const blank = () => " ";
  sheet.fill([c.left, c.front, c.right, c.rightTop, c.frontTop, c.leftTop], blank, depth, -1);
  if (lot.variant === "tower") {
    const apex = { x: (c.leftTop.x + c.rightTop.x) / 2, y: (c.backTop.y + c.frontTop.y) / 2 - 21 };
    sheet.fill([c.left, c.front, c.frontTop, c.leftTop], (_col, row) => (row % 2 ? ":" : null), depth, panes);
    wallLines(sheet, c, depth, walls);
    sheet.line([c.leftTop, apex, c.rightTop], depth, roofs);
    sheet.put(sheet.colOf((c.left.x + c.front.x) / 2), sheet.rowOf(c.leftTop.y + 12), "o", depth, panes);
    sheet.put(sheet.colOf(apex.x), sheet.rowOf(apex.y - 5), "+", depth, roofs);
    return;
  }
  const roof = gableRoof(c, lot.ridge, riseOf(lot), 2);
  sheet.fill(roof.gable, blank, depth, -1);
  if (plain) sheet.line([c.leftTop, c.left, c.front, c.right, c.rightTop], depth, walls);
  else wallLines(sheet, c, depth, walls);
  // The slope towards the viewer hatched along its fall, the lit one close, the dark one open.
  const lit = roof.facing === "b";
  sheet.fill(roof.front, (col, row) => (lit ? "/" : (col + row) % 2 ? "\\" : " "), depth, roofs);
  sheet.line([roof.front[0], roof.front[1]], depth, roofs);
  sheet.line([roof.ridge[0], roof.ridge[1]], depth, roofs);
  sheet.line([roof.gable[0], roof.gable[2], roof.gable[1]], depth, roofs);
  // Windows on both walls.
  for (const [p, q] of [[c.left, c.front], [c.front, c.right]] as const) {
    for (const t of plain ? [0.5] : [0.3, 0.72]) sheet.put(sheet.colOf(p.x + (q.x - p.x) * t), sheet.rowOf(p.y + (q.y - p.y) * t - lot.height * 0.5), "#", depth, panes);
  }
  if (lot.variant === "chapel") {
    const r = roof.ridge[1];
    sheet.put(sheet.colOf(r.x), sheet.rowOf(r.y - 12), "+", depth, roofs);
    sheet.put(sheet.colOf(r.x), sheet.rowOf(r.y - 4), "A", depth, roofs);
  }
}

function wallLines(sheet: Sheet, c: BoxCorners, depth: number, hand: number): void {
  sheet.line([c.leftTop, c.left, c.front, c.right, c.rightTop], depth, hand);
  sheet.line([c.front, c.frontTop], depth, hand);
}

function sketchObservatory(sheet: Sheet, from: number): void {
  const { x, y, z } = OBSERVATORY;
  const foot = y - z, depth = y + 11, R = 22, eaves = foot - 18;
  sheet.fill([{ x: x - R, y: foot + 6 }, { x: x - R, y: eaves }, { x: x - 13, y: eaves - R + 4 }, { x: x + 13, y: eaves - R + 4 }, { x: x + R, y: eaves }, { x: x + R, y: foot + 6 }], () => " ", depth, -1);
  const drum = sheet.hand(from, 220), dome = sheet.hand(from + 130, 280);
  sheet.fill([{ x: x - R, y: foot + 4 }, { x: x - R, y: eaves + 6 }, { x: x + R * 0.2, y: eaves + 6 }, { x: x + R * 0.2, y: foot + 4 }], () => ":", depth, drum);
  sheet.line([{ x: x - R, y: eaves }, { x: x - R, y: foot }, { x: x - R / 2, y: foot + 8 }, { x: x + R / 2, y: foot + 8 }, { x: x + R, y: foot }, { x: x + R, y: eaves }], depth, drum);
  sheet.line([{ x: x - R, y: eaves + 2 }, { x: x + R, y: eaves + 2 }], depth, drum);
  const arc: Dot[] = [];
  for (let k = 0; k <= 8; k++) arc.push({ x: x - Math.cos((k / 8) * Math.PI) * R, y: eaves - Math.sin((k / 8) * Math.PI) * R });
  sheet.line(arc, depth, dome);
  sheet.line([{ x: x - 8, y: eaves - 4 }, { x: x - 3, y: eaves - R + 2 }], depth, dome);
}

function sketchHarbour(sheet: Sheet, from: number): void {
  // The pier: its deck in planks.
  const deck = corners({ x: PIER.x, y: PIER.y, z: PIER.z, a: PIER.a, b: PIER.b, h: 0 });
  sheet.line([deck.left, deck.front], frontCorner(PIER).y, sheet.hand(from, 260));
  sheet.line([deck.back, deck.right], frontCorner(PIER).y, sheet.hand(from + 40, 260));
  for (const [i, m] of MOORINGS.entries()) {
    const hand = sheet.hand(from + 260 + i * 60, 140);
    const half = m.size === "dinghy" ? 8 : 15, col = sheet.colOf(m.x), row = sheet.rowOf(m.y);
    sheet.put(sheet.colOf(m.x - half), row, "\\", m.y, hand);
    for (let k = sheet.colOf(m.x - half) + 1; k < sheet.colOf(m.x + half); k++) sheet.put(k, row, "_", m.y, hand);
    sheet.put(sheet.colOf(m.x + half), row, "/", m.y, hand);
    if (m.size !== "dinghy") {
      const top = sheet.rowOf(m.y - (m.size === "sail" ? 40 : 24));
      for (let k = row - 1; k >= top; k--) sheet.put(col, k, "|", m.y, hand);
    }
  }
}

type EdgeKind = "back" | "lip" | "foot" | "shore";
interface Thread {
  kind: EdgeKind;
  points: (Dot & { depth: number })[];
}

/** Every edge of the ground seen from the front: the shores, the terraces' lips and their feet. */
function* sketchGround(sheet: Sheet, from: number): Generator<void, void, void> {
  const step = Math.max(2, sheet.cell.width / sheet.scale / 2);
  const open: Thread[] = [], done: Thread[] = [];
  const x0 = Math.max(ISLAND_BOX.x, sheet.left - 20), x1 = Math.min(ISLAND_BOX.x + ISLAND_BOX.width, sheet.left + (sheet.cols * sheet.cell.width) / sheet.scale + 20);
  let n = 0;
  for (let x = x0; x < x1; x += step) {
    if (n++ % 3 === 2) yield;
    const col = sheet.colOf(x), px = Math.round(x);
    const met: { kind: EdgeKind; y: number; depth: number }[] = [];
    let z = -1;
    for (let y = ISLAND_BOX.y; y < ISLAND_BOX.y + ISLAND_BOX.height + 60; y += 2) {
      const t = terrainAt(px, y);
      const next = t.z;
      if (next !== z && (Math.abs(next - z) > 5 || next < 0 || z < 0)) {
        if (z < 0) met.push({ kind: "back", y: y - next, depth: y });
        else if (next < 0) {
          if (z > 5) met.push({ kind: "lip", y: y - z, depth: y });
          met.push({ kind: "shore", y, depth: y });
        } else if (next < z) met.push({ kind: "lip", y: y - z, depth: y }, { kind: "foot", y: y - next, depth: y });
        else met.push({ kind: "back", y: y - next, depth: y });
      }
      if (z >= 0) {
        // Land: nothing behind it shows; a cliff's face has its stone.
        const low = next < 0 ? y : y - next, high = y - z;
        for (let row = sheet.rowOf(high); row <= sheet.rowOf(low - 1); row++) sheet.put(col, row, " ", y - 0.5, -1);
        if (low - high > 10) {
          const town = inTown(px, y);
          for (let row = sheet.rowOf(high + 6); row <= sheet.rowOf(low - 6); row++) {
            if (town ? col % 3 === 0 : hash2(col, row, 8) < 0.62) sheet.put(col, row, town ? "|" : hash2(col, row, 9) < 0.5 ? ":" : "|", y + 2, stone(sheet, from));
          }
        } else if (t.material === MATERIAL.grass || t.material === MATERIAL.scrub) {
          const row = sheet.rowOf(y - next);
          if (hash2(col, row, 5) < 0.15) sheet.put(col, row, hash2(col, row, 6) < 0.6 ? "." : "'", y + sheet.cell.height / sheet.scale, turf(sheet, from));
        }
      }
      z = next;
    }
    // Each edge goes on from the nearest one of its kind in the column before.
    const still: Thread[] = [];
    for (const m of met) {
      let best = -1, near = 13;
      for (const [i, thread] of open.entries()) {
        const last = thread.points[thread.points.length - 1];
        if (thread.kind === m.kind && Math.abs(last.y - m.y) < near) {
          near = Math.abs(last.y - m.y);
          best = i;
        }
      }
      const thread: Thread = best >= 0 ? open.splice(best, 1)[0] : { kind: m.kind, points: [] };
      thread.points.push({ x, y: m.y, depth: m.depth });
      still.push(thread);
    }
    // (An edge that something hides for a moment is still the same edge.)
    for (const thread of open.splice(0)) (x - thread.points[thread.points.length - 1].x < step * 4 ? still : done).push(thread);
    open.push(...still);
  }
  done.push(...open);
  yield;
  const START = { shore: 200, back: 380, lip: 480, foot: 560 } as const;
  for (const { kind, points } of done) {
    if (points.length < 5) continue;
    // From the lighthouse's end, or the other: half of the hands go one way.
    if (hash2(points.length, Math.round(points[0].y), 1) < 0.65) points.reverse();
    const hand = sheet.hand(from + START[kind] + hash2(Math.round(points[0].x), 1, 2) * 120, Math.min(560, 120 + points.length * 4));
    sheet.profile(points, hand);
  }
}
const kept = new WeakMap<Sheet, Map<string, number>>();
/** A hand shared by many small marks. */
function shared(sheet: Sheet, name: string, start: number, duration: number): number {
  let hands = kept.get(sheet);
  if (!hands) kept.set(sheet, (hands = new Map()));
  let hand = hands.get(name);
  if (hand === undefined) hands.set(name, (hand = sheet.hand(start, duration)));
  return hand;
}
const stone = (sheet: Sheet, from: number) => shared(sheet, "stone", from + 420, 560);
const turf = (sheet: Sheet, from: number) => shared(sheet, "turf", from + 900, 450);

/** Pine by pine, from the back of each wood to its front, a hand for every dozen. */
function* sketchWoods(sheet: Sheet, from: number): Generator<void, void, void> {
  const spots = yield* treeSpots();
  yield;
  for (const [i, s] of spots.entries()) {
    if (i % 60 === 59) yield;
    const hand = shared(sheet, `wood ${Math.floor(s.x / 90)} ${Math.floor(s.y / 60)}`, from + 540 + hash2(Math.floor(s.x / 90), Math.floor(s.y / 60), 4) * 260, 420);
    const foot = s.y - terrainAt(s.x, s.y).z, col = sheet.colOf(s.x);
    if (s.kind === "shrub") {
      sheet.put(col, sheet.rowOf(foot - 3), "o", s.y, hand);
      continue;
    }
    const top = sheet.rowOf(foot - s.h + 3), low = sheet.rowOf(foot - 5);
    for (let row = top; row <= low; row++) sheet.put(col, row, row === top ? "^" : "A", s.y + 0.1, hand);
    if (s.h > 21) {
      sheet.put(col - 1, low, "/", s.y, hand);
      sheet.put(col + 1, low, "\\", s.y, hand);
    }
  }
}

function sketchSky(sheet: Sheet, from: number): void {
  const right = sheet.left + (sheet.cols * sheet.cell.width) / sheet.scale;
  // The far shores.
  const heights = coastHeights();
  let shore: Dot[] = [];
  const draw = () => {
    if (shore.length > 3) sheet.line(shore, FAR.coast + 1, sheet.hand(from + 330, 420));
    shore = [];
  };
  for (let x = Math.max(0, Math.floor(sheet.left)); x < Math.min(WORLD.width, right); x += 6) {
    if (heights[x] > 3) shore.push({ x, y: HORIZON - heights[x] });
    else draw();
  }
  draw();
  // The moon: its rim, and the sea of shadow on its right.
  const { x: mx, y: my, r } = MOON;
  const moon = sheet.hand(from + 900, 260);
  for (let row = sheet.rowOf(my - r); row <= sheet.rowOf(my + r); row++) {
    for (let col = sheet.colOf(mx - r); col <= sheet.colOf(mx + r); col++) {
      const p = sheet.at(col, row), d = Math.hypot(p.x - mx, p.y - my) / r;
      if (d < 1.02) sheet.put(col, row, p.x > mx + r * 0.35 ? ":" : d > 0.72 && Math.abs(p.y - my) < r * 0.6 ? "(" : "#", FAR.sky + 2, moon);
    }
  }
  // The stars: the named ones large, the rest scattered by several hands.
  for (const [i, s] of STARS.entries()) {
    const hand = sheet.hand(from + 1010 + i * 50, 160), col = sheet.colOf(s.x), row = sheet.rowOf(s.y);
    sheet.put(col, row, "*", FAR.sky + 2, hand);
    if (s.size < 3) continue;
    for (const [dc, dr, c] of [[-1, 0, "-"], [1, 0, "-"], [0, -1, "|"], [0, 1, "|"], [-2, 0, "."], [2, 0, "."]] as const) sheet.put(col + dc, row + dr, c, FAR.sky + 1, hand);
  }
  for (let col = 0; col < sheet.cols; col++) {
    for (let row = 0; row < sheet.rowOf(HORIZON - 14); row++) {
      const roll = hash2(col, row, 71), thin = 0.035 * (1 - (row / sheet.rowOf(HORIZON)) * 0.7);
      if (roll < thin && sheet.free(col, row)) sheet.put(col, row, roll < thin * 0.62 ? "." : roll < thin * 0.8 ? "'" : roll < thin * 0.94 ? "+" : "*", FAR.sky, shared(sheet, `sky ${Math.floor(hash2(col, row, 72) * 9)}`, from + 860 + Math.floor(hash2(col, row, 72) * 9) * 45, 260));
    }
  }
}

/** The sea in short strokes that thin out towards the viewer, the moon's path, and the stacks. */
function sketchSea(sheet: Sheet, from: number): void {
  for (const s of SEA_STACKS) {
    const hand = shared(sheet, "stacks", from + 700, 300), row = sheet.rowOf(s.y - 5);
    sheet.put(sheet.colOf(s.x - s.width / 2), row, "/", s.y, hand);
    for (let col = sheet.colOf(s.x - s.width / 2) + 1; col < sheet.colOf(s.x + s.width / 2); col++) sheet.put(col, row, "^", s.y, hand);
    sheet.put(sheet.colOf(s.x + s.width / 2), row, "\\", s.y, hand);
  }
  for (let row = sheet.rowOf(HORIZON) + 1; row < sheet.rows; row++) {
    const y = sheet.at(0, row).y, far = Math.max(0, 1 - (y - HORIZON) / 190);
    let run = 0;
    for (let col = 0; col < sheet.cols; col++) {
      const x = sheet.at(col, row).x, path = Math.abs(x - MOON.x) < 5 + (y - HORIZON) * 0.05;
      if (run <= 0 && hash2(col, row, 81) < (path ? 0.5 : 0.035 + far * far * 0.16)) run = 1 + Math.floor(hash2(col, row, 82) * (path ? 3 : 2 + far));
      if (run-- > 0 && sheet.free(col, row)) sheet.put(col, row, far > 0.6 && !path ? "-" : "~", FAR.water, shared(sheet, `sea ${row % 12}`, from + 340 + (row % 12) * 50, 560));
    }
  }
}
