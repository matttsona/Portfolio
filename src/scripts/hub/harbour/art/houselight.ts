// The light of a project's house: its windows and its belfry lit, and what that light does round them. Worked
// out once for a house (scene.ts), from where everything in the picture stands: the glow is in the air about
// the openings, so it shows over what is behind the house and never over what stands in front of it; it
// spills on the house's own walls beside each opening, not on its roof, which the light in the belfry is under;
// it falls on the ground before the house as a flat pool. Every pixel gets the strength of the light
// at which it takes its colour (the Bayer matrix's order), so a frame's light is one comparison a pixel
// (layers.ts), stronger or weaker without any new shape.

import { bayer } from "../dither";
import type { Box, Point } from "../iso";
import { frontCorner, terrainAt, type Lot } from "../world";
import { DEPTH_STEP, ownedBy, type WorldPicture } from "./paint-world";
import { INK } from "./raster";

export interface HouseLight {
  /** The house itself as it is seen, without what others hide of it: what a pointer finds (marks.ts). */
  seen: Box;
  /** The box the light is in. */
  box: Box;
  /** For each pixel of the box, the strength (in STRENGTHS of full) from which it is lit; 0: never. */
  from: Uint8Array;
  /** Where the light comes from: the middle of the belfry, or of the windows. */
  source: Point;
  /** What hangs dark in the openings (indices in the box). */
  hung: number[];
}
/** `from` counts strength in this many steps of 1. */
export const STRENGTHS = 96;

/** How far the light of a belfry and of a window goes in the air, and on the ground (world px). */
const AIR = { belfry: 46, window: 17 } as const;
const GROUND = 30;
/** The densest the glow gets on bare paper, however strong the light. */
const THICKEST = 0.6;

const falloff = (d: number, reach: number) => (d >= reach ? 0 : (1 - d / reach) ** 2);
const outside = (b: Box, x: number, y: number) => Math.hypot(Math.max(b.x - x, 0, x - b.x - b.width + 1), Math.max(b.y - y, 0, y - b.y - b.height + 1));

/** The box that holds some pixels (x then y). */
function boxOf(pixels: readonly number[]): Box {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (let k = 0; k < pixels.length; k += 2) {
    x0 = Math.min(x0, pixels[k]);
    x1 = Math.max(x1, pixels[k]);
    y0 = Math.min(y0, pixels[k + 1]);
    y1 = Math.max(y1, pixels[k + 1]);
  }
  return { x: x0, y: y0, width: x1 - x0 + 1, height: y1 - y0 + 1 };
}

/** A house as it is seen: down to where the houses in front of it hide most of it. */
function seenBox({ town }: WorldPicture, lot: Lot): Box {
  const rows = new Map<number, [from: number, to: number, count: number]>();
  for (let k = 0; k < town.depth.length; k++) {
    const x = town.x + (k % town.width), y = town.y + Math.floor(k / town.width);
    if (!ownedBy(lot, x, town.depth[k] / DEPTH_STEP)) continue;
    const [from, to, count] = rows.get(y) ?? [x, x, 0];
    rows.set(y, [Math.min(from, x), Math.max(to, x), count + 1]);
  }
  const widest = Math.max(...[...rows.values()].map(([, , count]) => count));
  const last = Math.max(...[...rows].filter(([, [, , count]]) => count >= widest / 2).map(([y]) => y));
  return boxOf([...rows].filter(([y]) => y <= last).flatMap(([y, [from, to]]) => [from, y, to, y]));
}

const made = new Map<string, HouseLight>();

/** A house's light, worked out in short steps the first time (paintWorldSteps). */
export function* houseLightSteps(world: WorldPicture, lot: Lot): Generator<void, HouseLight, void> {
  const done = made.get(lot.id);
  if (done) return done;
  const front = frontCorner(lot);
  const opening = world.openings.find((o) => o.owner === lot.id);
  // A belfry has an arch in each wall: one light each side of the corner between them.
  const arches = [-1, 1].flatMap((side) => {
    const own = opening?.pixels.filter((_, i, all) => (all[i - (i % 2)] < front.x ? -1 : 1) === side) ?? [];
    return own.length ? [boxOf(own)] : [];
  });
  const windows = world.windows.filter((w) => w.owner === lot.id).map((w) => boxOf(w.pixels));

  const reach = arches.length ? AIR.belfry : AIR.window;
  const corners = (boxes: readonly Box[]) => boxes.flatMap((b) => [b.x, b.y, b.x + b.width - 1, b.y + b.height - 1]);
  const all = boxOf(corners([...arches, ...windows])), lamp = boxOf(corners(arches.length ? arches : windows));
  const box: Box = { x: all.x - reach, y: all.y - reach, width: all.width + reach * 2, height: Math.max(all.y + all.height + reach, front.y + GROUND) - all.y + reach };
  const from = new Uint8Array(box.width * box.height);

  const { town, land } = world;
  const own = Math.round((front.y + 0.25) * DEPTH_STEP);
  const eaves = Math.max(0, terrainAt(Math.round(front.x), Math.round(front.y) - 2).z) + lot.height;
  const depthAt = (x: number, y: number) => (x >= town.x && y >= town.y && x < town.x + town.width && y < town.y + town.height ? town.depth[(y - town.y) * town.width + x - town.x] : -32768);
  const isMine = (k: number) => {
    const x = box.x + (k % box.width);
    return depthAt(x, box.y + Math.floor(k / box.width)) === own && x >= lot.x - lot.b - 4 && x <= lot.x + lot.a + 4;
  };
  for (let j = 0; j < box.height; j++) {
    if (j % 24 === 23) yield;
    for (let i = 0; i < box.width; i++) {
      const x = box.x + i, y = box.y + j;
      const at = depthAt(x, y), mine = isMine(j * box.width + i);
      let light = 0;
      if (mine || at < own) {
        // Under the roof: its slopes are the house's, over the walls' tops.
        const wallTop = front.y - Math.abs(x - front.x) / 2 - eaves;
        if (!mine || y >= wallTop) {
          for (const b of arches) {
            const d = outside(b, x, y);
            // The roof over the belfry throws its shadow up into the air.
            const up = Math.max(0, b.y - y) / (d + 6);
            light = Math.max(light, falloff(d, AIR.belfry) * (1 - 0.75 * up * up));
          }
          for (const b of windows) light = Math.max(light, 0.85 * falloff(outside(b, x, y), AIR.window));
        }
      } else {
        // In front of it: only the ground takes its light.
        const row = Math.floor(at / DEPTH_STEP);
        if (terrainAt(x, row).z !== row - y) continue;
        const d = Math.hypot(x - front.x, (row - front.y) * 2);
        light = 0.6 * falloff(d, GROUND * 2);
      }
      if (light <= 0) continue;
      // On ink the light shows as its colour; bare paper takes it more sparsely, and the house's own walls,
      // which it only grazes, least of all: they stay walls round their openings.
      const k = (y - land.y) * land.width + x - land.x;
      const inked = x >= land.x && y >= land.y && x < land.x + land.width && y < land.y + land.height && land.pixels[k] === INK;
      const level = (bayer(x, y) + 0.5) / 64;
      // The openings stay the brightest: the air beside them never fills up.
      if (!inked && level > THICKEST) continue;
      const strength = (level / (light * (inked ? 2.4 : mine ? 0.3 : 0.9))) * STRENGTHS;
      if (strength < 255) from[j * box.width + i] = Math.max(1, Math.ceil(strength));
    }
  }
  const index = (pixels: readonly number[]) => {
    const list: number[] = [];
    for (let k = 0; k < pixels.length; k += 2) list.push((pixels[k + 1] - box.y) * box.width + pixels[k] - box.x);
    return list;
  };
  const lit = index(opening?.pixels ?? []), hung = new Set(index(opening?.hung ?? []));
  // Round a belfry's arches, whose light is as bright as the walls beside them, a dark edge.
  for (const k of lit) for (const beside of [k - 1, k + 1, k - box.width, k + box.width]) if (isMine(beside)) hung.add(beside);
  for (const w of world.windows) if (w.owner === lot.id) lit.push(...index(w.pixels));
  for (const k of lit) {
    from[k] = 1;
    hung.delete(k);
  }
  yield;
  const light: HouseLight = { seen: seenBox(world, lot), box, from, source: { x: lamp.x + lamp.width / 2, y: lamp.y + lamp.height / 2 }, hung: [...hung] };
  made.set(lot.id, light);
  return light;
}
