// Boats moored in the harbour: a fishing boat with its wheelhouse, a sailing boat with its mast and
// furled sail, a dinghy with its oars. Each is painted in a few frames of a slow rock (the hull bobs a
// pixel, the mast sways), with ripples at the waterline; the scene picks the frame.

import { groundToScreen, type Point } from "../iso";
import { dithered } from "../dither";
import type { Mooring } from "../world";
import { INK, PAPER, polygon, Raster, type Shade } from "./raster";

export const BOAT_FRAMES = 4;
/** Each frame's picture is this big, with the mooring point at ANCHOR. */
export const BOAT_BOX = { width: 84, height: 90 } as const;
export const ANCHOR = { x: 42, y: 69 } as const;

const SIZES = {
  dinghy: { length: 18, beam: 8, deck: 3 },
  boat: { length: 34, beam: 14, deck: 5 },
  sail: { length: 30, beam: 12, deck: 5 },
} as const;

/** One frame of a boat at its mooring, as a small picture (CLEAR around it). */
export function paintBoat(mooring: Mooring, frame: number): Raster {
  const r = new Raster(BOAT_BOX.width, BOAT_BOX.height);
  r.depthAt = 0;
  const size = SIZES[mooring.size];
  const bob = [0, 1, 0, -1][frame % 4];
  const sway = [0, 1, 0, -1][(frame + 1) % 4];
  // Ground → picture: the hull's axis runs along the mooring's heading, centred on the anchor.
  const at = (u: number, v: number, z: number): Point => {
    const a = mooring.heading === "b" ? v : u - size.length / 2;
    const b = mooring.heading === "b" ? u - size.length / 2 : -v;
    const p = groundToScreen(a, b, z);
    return { x: ANCHOR.x + p.x, y: ANCHOR.y + p.y + bob };
  };
  const half = size.beam / 2;
  const outline = (z: number, shrink = 0): Point[] => [
    at(shrink, -half + shrink, z),
    at(size.length * 0.62, -half + shrink, z),
    at(size.length - shrink, 0, z),
    at(size.length * 0.62, half - shrink, z),
    at(shrink, half - shrink, z),
  ];

  // Ripples at the waterline, around the hull.
  for (let k = 0; k < 8; k++) {
    const u = (k / 7) * size.length;
    for (const side of [-1, 1]) {
      const p = at(u, side * (half + 3), 0);
      if ((k + frame + (side > 0 ? 1 : 0)) % 3 === 0) continue;
      for (let i = 0; i < 3; i++) r.put(Math.round(p.x) + i, Math.round(p.y - bob), INK);
    }
  }

  // The hull: its sides from the waterline to the deck, then the deck.
  const hull: Shade = (x, y) => (dithered(x, y, 0.18) ? INK : PAPER);
  for (let z = 0; z < size.deck; z++) r.fill(polygon(outline(z, z === 0 ? 1 : 0)), z === size.deck - 1 ? () => INK : hull);
  const deck = polygon(outline(size.deck));
  r.fill(deck, (x, y) => ((2 * y + (mooring.heading === "b" ? x : -x)) % 6 === 0 ? INK : PAPER));
  r.outline(deck, INK);
  // The gunwale: a bright rail along the deck's lit edge.
  const rail = outline(size.deck, 1);
  for (let k = 0; k + 1 < 3; k++) r.line(Math.round(rail[k].x), Math.round(rail[k].y), Math.round(rail[k + 1].x), Math.round(rail[k + 1].y), PAPER);

  if (mooring.size === "boat") {
    // The wheelhouse, aft: a little box with a dark window.
    const base = at(size.length * 0.22, -3, size.deck);
    const w = 10, h = 9;
    r.rect(Math.round(base.x) - w / 2, Math.round(base.y) - h, w, h, (x, y) => {
      const i = x - (Math.round(base.x) - w / 2), j = y - (Math.round(base.y) - h);
      if (i === 0 || i === w - 1 || j === 0 || j === 1) return INK;
      if ((j === 3 || j === 4) && i > 1 && i < w - 2 && i !== w / 2) return PAPER; // its windows
      return i < w / 2 ? (dithered(x, y, 0.5) ? INK : PAPER) : PAPER;
    });
    r.rect(Math.round(base.x) - w / 2 - 1, Math.round(base.y) - h - 1, w + 2, 1, () => INK);
    // A short mast with its lamp and a stay.
    const foot = at(size.length * 0.6, 0, size.deck);
    r.line(Math.round(foot.x), Math.round(foot.y), Math.round(foot.x) + sway, Math.round(foot.y) - 18, INK);
    r.put(Math.round(foot.x) + sway - 1, Math.round(foot.y) - 17, INK);
    r.put(Math.round(foot.x) + sway + 1, Math.round(foot.y) - 17, INK);
    const bow = at(size.length, 0, size.deck);
    for (let t = 0.15; t < 1; t += 0.15) r.put(Math.round(foot.x + sway + (bow.x - foot.x - sway) * t), Math.round(foot.y - 18 + (bow.y - foot.y + 18) * t), INK);
  } else if (mooring.size === "sail") {
    const foot = at(size.length * 0.55, 0, size.deck);
    const top = { x: Math.round(foot.x) + sway * 2, y: Math.round(foot.y) - 39 };
    r.line(Math.round(foot.x), Math.round(foot.y), top.x, top.y, INK);
    // The boom along the deck, with the furled sail lashed on it.
    const boomEnd = at(size.length * 0.1, 0, size.deck + 6);
    r.line(Math.round(foot.x), Math.round(foot.y) - 6, Math.round(boomEnd.x), Math.round(boomEnd.y), INK);
    r.line(Math.round(foot.x), Math.round(foot.y) - 7, Math.round(boomEnd.x), Math.round(boomEnd.y) - 1, PAPER);
    r.line(Math.round(foot.x), Math.round(foot.y) - 8, Math.round(boomEnd.x), Math.round(boomEnd.y) - 2, INK);
    for (let t = 0.15; t < 1; t += 0.22) {
      const lx = Math.round(foot.x + (boomEnd.x - foot.x) * t), ly = Math.round(foot.y - 7 + (boomEnd.y - foot.y + 6) * t);
      r.put(lx, ly, INK);
    }
    // Stays to the bow and the stern, and the spreaders.
    const bow = at(size.length, 0, size.deck);
    const stern = at(0, 0, size.deck);
    for (let t = 0.08; t < 1; t += 0.09) {
      r.put(Math.round(top.x + (bow.x - top.x) * t), Math.round(top.y + (bow.y - top.y) * t), INK);
      if (t > 0.2) r.put(Math.round(top.x + (stern.x - top.x) * t), Math.round(top.y + (stern.y - top.y) * t), INK);
    }
    for (let dx = -3; dx <= 3; dx++) r.put(top.x + Math.round((dx * 2) / 3), top.y + 14, INK);
    r.put(top.x - 1, top.y, INK);
    r.put(top.x - 2, top.y + 1, INK);
    r.put(top.x - 3, top.y + 1, INK);
  } else {
    // Oars resting across the dinghy.
    const p = at(size.length * 0.42, -half - 3, size.deck), q = at(size.length * 0.55, half + 3, size.deck);
    r.line(Math.round(p.x), Math.round(p.y), Math.round(q.x), Math.round(q.y), INK);
    r.line(Math.round(p.x), Math.round(p.y) - 1, Math.round(p.x) + 2, Math.round(p.y), INK);
    // The thwart: a bright seat across the middle.
    const s0 = at(size.length * 0.5, -half + 1, size.deck), s1 = at(size.length * 0.5, half - 1, size.deck);
    r.line(Math.round(s0.x), Math.round(s0.y), Math.round(s1.x), Math.round(s1.y), PAPER);
  }
  return r;
}

/** The boats' world anchor: where a mooring's picture's ANCHOR lands. */
export function boatOrigin(mooring: Mooring): Point {
  return { x: mooring.x - ANCHOR.x, y: mooring.y - ANCHOR.y };
}
