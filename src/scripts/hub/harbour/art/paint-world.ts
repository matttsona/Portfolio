// The whole static world, painted once into indexed pictures (pure: no DOM): the sky, the land with
// everything on it (in its own box), the lighthouse alone, the boats' frames, the sea's tiles, and what
// the scene needs to animate them — the windows' panes, the lamps, the beams' origins, the twinkling
// stars and a map of sky, sea and land for the pointer. layers.ts turns them into canvases in the theme's
// colours, and in its negative; nothing here depends on the theme, so a theme switch only recolours. The
// first call paints, in short steps (scene.ts); it is cached for the rest of the visit.

import type { Point } from "../iso";
import { HORIZON, ISLAND_BOX, LANTERNS, LOTS, MATERIAL, MOORINGS, OBSERVATORY, SEA_ROCKS, SEA_STACKS, WORLD, forestDensity, forestDepth, frontCorner, inIsoRect, terrainAt, type Lot, type Mooring } from "../world";
import { BOAT_BOX, BOAT_FRAMES, boatOrigin, paintBoat } from "./boats";
import { paintHouse, type PaintedWindow } from "./houses";
import { paintLantern } from "./lanterns";
import { shadeFromLamp } from "./lamplight";
import { LIGHTHOUSE_BOX, paintLighthouse } from "./lighthouse";
import { fbm, hash2, random } from "./noise";
import { paintObservatory } from "./observatory";
import { paintPier, paintQuayClutter } from "./pier";
import { CLEAR, HUNG, INK, OPEN, PANE, PAPER, SHADED, Raster } from "./raster";
import { paintBoulder, paintSeaStack } from "./rocks";
import { paintSeaTiles } from "./sea";
import { paintSky, type Twinkle } from "./sky";
import { paintTerrain } from "./terrain";
import { paintPine, paintPineShadow, paintShrub } from "./trees";

/** A small indexed picture placed in the world. */
export interface Sprite {
  x: number;
  y: number;
  width: number;
  height: number;
  pixels: Uint8Array;
}

export interface LitWindow extends PaintedWindow {
  /** The pane pixels left visible (world coordinates, x then y). */
  pixels: number[];
}

export interface BoatPicture {
  mooring: Mooring;
  frames: Sprite[];
  /** The land in front of the boat, laid back over it. */
  front: Sprite;
}

/** The arches of a house's belfry still in view (world pixels, x then y), and what hangs in them. */
export interface Opening {
  owner: string;
  pixels: number[];
  hung: number[];
}

/** How far in front each pixel of the town stands (its raster's depth, times DEPTH_STEP), for a house's own light (houselight.ts). */
export interface TownDepth {
  x: number;
  y: number;
  width: number;
  height: number;
  depth: Int16Array;
}
export const DEPTH_STEP = 4;

export const ZONE = { sky: 0, sea: 1, land: 2 } as const;

export interface WorldPicture {
  width: number;
  height: number;
  /** WORLD.width × HORIZON. */
  sky: Uint8Array;
  /** The land and everything on it, in the box that holds it: CLEAR where the sea or the sky shows. */
  land: Sprite;
  /**
   * The same cut where whole columns are empty: the island (first: the largest) and the rocks out at sea.
   * The scene keeps many copies of the land, and most of its box is open water. A pixel the lighthouse's
   * lamp does not reach has SHADED added to its colour.
   */
  pieces: Sprite[];
  /** How far each step of the lighthouse's beam goes in each of SHADE_STEPS directions: behind the island, no further. */
  beamReach: Float32Array;
  /** The lighthouse's own pixels (CLEAR around them): laid back over its beam, which leaves it as it is. */
  lighthouse: Sprite;
  /** WORLD.width × WORLD.height: sky, sea or land (ZONE). */
  zones: Uint8Array;
  windows: LitWindow[];
  /** The houses' openings without a pane: dark in the picture, lit only in a project's house. */
  openings: Opening[];
  town: TownDepth;
  flames: Point[];
  observatoryBeam: Point;
  lighthouseLamp: Point;
  twinkles: Twinkle[];
  boats: BoatPicture[];
  /** seaTiles[level][frame]. */
  seaTiles: Uint8Array[][];
}

let cached: WorldPicture | null = null;

/** The painted world, at once (the same on every call: painted on the first, kept for the visit). */
export function paintWorld(): WorldPicture {
  const steps = paintWorldSteps();
  for (;;) {
    const step = steps.next();
    if (step.done) return step.value;
  }
}

/**
 * The painted world as a generator: it pauses (yields) every few milliseconds of work, so the scene can
 * paint it in short tasks and keep the page responsive (scene.ts). Cached like paintWorld.
 */
export function* paintWorldSteps(): Generator<void, WorldPicture, void> {
  if (cached) return cached;
  const { width, height } = WORLD;

  const skyRaster = new Raster(width, HORIZON);
  const { twinkles } = yield* paintSky(skyRaster);
  yield;

  const land = new Raster(width, height);
  const hits = yield* paintTerrain(land, ISLAND_BOX);
  const windows: PaintedWindow[] = [];
  yield;

  // Things on the ground, each at its own depth.
  paintPier(land);
  paintQuayClutter(land);
  yield;
  const observatoryBeam = paintObservatory(land, windows);
  const tower = new Raster(LIGHTHOUSE_BOX.width, LIGHTHOUSE_BOX.height, LIGHTHOUSE_BOX.x, LIGHTHOUSE_BOX.y);
  const lighthouseLamp = paintLighthouse(tower);
  forEachPixel(tower, (x, y, c, depth) => {
    land.depthAt = depth;
    land.put(x, y, c);
  });
  yield;
  for (const [i, lot] of LOTS.entries()) {
    paintHouse(land, lot, Math.max(0, terrainAt(...centreOf(lot)).z), windows);
    yield;
  }
  yield* scatterTrees(land);
  yield* scatterBoulders(land);
  yield;
  const flames = LANTERNS.map((l) => paintLantern(land, l.x, l.y, l.height));
  yield;

  // Panes: dark in the picture; each window keeps the pixels of its pane still in view.
  const lit: LitWindow[] = windows.map((w) => {
    const pixels: number[] = [];
    for (let y = w.y; y < w.y + w.height; y++) {
      for (let x = w.x; x < w.x + w.width; x++) if (land.get(x, y) === PANE) pixels.push(x, y);
    }
    return { ...w, pixels };
  }).filter((w) => w.pixels.length > 0);
  const openings: Opening[] = [];
  for (let i = 0; i < land.colour.length; i++) {
    const c = land.colour[i];
    if (c === PANE) land.colour[i] = PAPER;
    else if (c >= OPEN) {
      const x = i % width, y = Math.floor(i / width);
      const { id } = LOTS.find((lot) => ownedBy(lot, x, land.depth[i]))!;
      let opening = openings.find((o) => o.owner === id);
      if (!opening) openings.push((opening = { owner: id, pixels: [], hung: [] }));
      (c === HUNG ? opening.hung : opening.pixels).push(x, y);
      land.colour[i] = c === HUNG ? INK : PAPER;
    }
  }
  yield;
  const town = townDepth(land);
  yield;

  // The sky, sea and land map, and the box the land takes.
  const zones = new Uint8Array(width * height);
  const box: { x0: number; y0: number; x1: number; y1: number } = { x0: width, y0: height, x1: -1, y1: -1 };
  for (let y = 0; y < height; y++) {
    if (y % 20 === 19) yield;
    for (let x = 0; x < width; x++) {
      const i = y * width + x;
      if (land.colour[i] !== CLEAR) {
        zones[i] = ZONE.land;
        if (x < box.x0) box.x0 = x;
        if (x > box.x1) box.x1 = x;
        if (y < box.y0) box.y0 = y;
        box.y1 = y;
      } else zones[i] = y < HORIZON ? ZONE.sky : ZONE.sea;
    }
  }

  const boats: BoatPicture[] = [];
  for (const mooring of MOORINGS) {
    boats.push(boatPicture(land, mooring));
    yield;
  }
  const seaTiles = paintSeaTiles();
  yield;

  // The lighthouse's own pixels, where nothing nearer covers them.
  const lighthouse: Sprite = { x: tower.left, y: tower.top, width: tower.width, height: tower.height, pixels: new Uint8Array(tower.colour.length) };
  forEachPixel(tower, (x, y, c, depth) => {
    if (land.get(x, y) === c && land.depthOf(x, y) === depth) lighthouse.pixels[(y - tower.top) * tower.width + (x - tower.left)] = c;
  });

  // What the lighthouse's lamp reaches: marked in the pieces only, for its negative.
  const shaded = new Uint8Array(land.colour.length);
  const beamReach = yield* shadeFromLamp(land, shaded, hits, lighthouseLamp);
  yield;

  const landSprite = crop(land, box.x0, box.y0, box.x1 - box.x0 + 1, box.y1 - box.y0 + 1);
  yield;
  cached = {
    width,
    height,
    sky: skyRaster.colour,
    land: landSprite,
    pieces: cutApart(land, landSprite, shaded),
    beamReach,
    lighthouse,
    zones,
    windows: lit,
    openings,
    town,
    flames,
    observatoryBeam,
    lighthouseLamp,
    twinkles,
    boats,
    seaTiles,
  };
  return cached;
}

/** Whether a pixel painted at `depth` in column `x` is this house's (paintHouse gives all of a house one depth). */
export function ownedBy(lot: Lot, x: number, depth: number): boolean {
  return depth === Math.fround(frontCorner(lot).y + 0.25) && x >= lot.x - lot.b - 4 && x <= lot.x + lot.a + 4;
}

/** Room round the houses for the light of the outermost ones. */
const TOWN_MARGIN = 80;
function townDepth(land: Raster): TownDepth {
  const x = Math.min(...LOTS.map((l) => l.x - l.b)) - TOWN_MARGIN, y = Math.min(...LOTS.map((l) => l.y - l.height)) - TOWN_MARGIN;
  const width = Math.max(...LOTS.map((l) => l.x + l.a)) + TOWN_MARGIN - x, height = Math.max(...LOTS.map((l) => frontCorner(l).y)) + TOWN_MARGIN - y;
  const depth = new Int16Array(width * height);
  // (Open water and sky are the farthest there is.)
  for (let j = 0; j < height; j++) for (let i = 0; i < width; i++) depth[j * width + i] = Math.max(-32768, Math.round(land.depthOf(x + i, y + j) * DEPTH_STEP));
  return { x, y, width, height, depth };
}

/** Every painted pixel of a raster, in world coordinates, with its colour and depth. */
function forEachPixel(r: Raster, visit: (x: number, y: number, colour: number, depth: number) => void): void {
  for (let j = 0; j < r.height; j++) {
    for (let i = 0; i < r.width; i++) {
      const k = j * r.width + i;
      if (r.colour[k] !== CLEAR) visit(r.left + i, r.top + j, r.colour[k], r.depth[k]);
    }
  }
}

/** A box of a world-wide raster as a sprite. */
function crop(r: Raster, x: number, y: number, width: number, height: number, shaded?: Uint8Array): Sprite {
  const pixels = new Uint8Array(Math.max(0, width) * Math.max(0, height));
  for (let j = 0; j < height; j++) pixels.set(r.colour.subarray((y + j) * r.width + x, (y + j) * r.width + x + width), j * width);
  if (shaded) {
    for (let j = 0; j < height; j++) for (let i = 0; i < width; i++) if (shaded[(y + j) * r.width + x + i]) pixels[j * width + i] |= SHADED;
  }
  return { x, y, width, height, pixels };
}

/** The parts of the land with at least PIECE_GAP empty columns between them, each in its own box, the largest first. */
const PIECE_GAP = 24;
function cutApart(r: Raster, land: Sprite, shaded: Uint8Array): Sprite[] {
  const pieces: Sprite[] = [];
  let x0 = -1, x1 = -1, y0 = land.height, y1 = -1;
  const close = () => {
    if (x0 >= 0) pieces.push(crop(r, land.x + x0, land.y + y0, x1 - x0 + 1, y1 - y0 + 1, shaded));
    x0 = x1 = y1 = -1;
    y0 = land.height;
  };
  for (let x = 0; x < land.width; x++) {
    let top = -1, bottom = -1;
    for (let y = 0; y < land.height; y++) {
      if (land.pixels[y * land.width + x] === CLEAR) continue;
      if (top < 0) top = y;
      bottom = y;
    }
    if (top < 0) continue;
    if (x0 >= 0 && x - x1 > PIECE_GAP) close();
    if (x0 < 0) x0 = x;
    x1 = x;
    y0 = Math.min(y0, top);
    y1 = Math.max(y1, bottom);
  }
  close();
  return pieces.sort((p, q) => q.width * q.height - p.width * p.height);
}

function centreOf(lot: Lot): [number, number] {
  const f = frontCorner(lot);
  return [Math.round(f.x + (lot.b - lot.a) / 2), Math.round(f.y - (lot.a + lot.b) / 4)];
}

/** Whether a point is on, or within `margin` pixels of, a house's footprint. */
function nearLot(x: number, y: number, margin: number): boolean {
  return LOTS.some((lot) => {
    const grown = { x: lot.x, y: lot.y - margin, a: lot.a + margin * 2, b: lot.b + margin * 2 };
    return inIsoRect(grown, x, y) || inIsoRect(lot, x, y);
  });
}

/** Where a tree stands on the ground, and how tall it is. */
export interface TreeSpot {
  x: number;
  y: number;
  h: number;
  kind: "pine" | "shrub";
}
let spotted: TreeSpot[] | null = null;

/**
 * Pines in the woods (world.ts FORESTS) and a few alone on the hill; shrubs at the woods' edges: from the
 * back to the front, worked out once (the first load's intro draws them too).
 */
export function* treeSpots(): Generator<void, TreeSpot[], void> {
  if (spotted) return spotted;
  const rand = random(4242);
  const spots: TreeSpot[] = [];
  for (let y = ISLAND_BOX.y; y < ISLAND_BOX.y + ISLAND_BOX.height; y += 3) {
    if (y % 6 === 0) yield;
    for (let x = ISLAND_BOX.x + (y % 6 === 0 ? 0 : 3); x < ISLAND_BOX.x + ISLAND_BOX.width; x += 6) {
      const px = x + Math.floor(rand() * 5) - 2, py = y + Math.floor(rand() * 3);
      const t = terrainAt(px, py);
      if (t.material !== MATERIAL.grass && t.material !== MATERIAL.scrub) continue;
      // Never on a terrace's edge: the ground just in front must be the same level.
      if ([[0, 3], [-4, 2], [4, 2], [0, 6]].some(([dx, dy]) => terrainAt(px + dx, py + dy).z !== t.z)) continue;
      if (nearLot(px, py, 6)) continue;
      if (Math.hypot(px - OBSERVATORY.x, (py - OBSERVATORY.y) * 2) < 78) continue; // the observatory's clearing
      // Lone pines on the scrub, a very few on the grass; the forests thicker towards their hearts, with
      // shrubs and gaps at their edges, so each wood keeps a silhouette.
      let chance = t.material === MATERIAL.scrub ? 0.02 : 0.004;
      const depth = forestDepth(px, py);
      if (depth < 1) chance = Math.max(chance, forestDensity(px, py) * 0.14 * Math.min(1, (1 - depth) * 2.5));
      if (rand() > chance) continue;
      const shrub = depth > 0.7 && depth < 1 && rand() < 0.35;
      spots.push({ x: px, y: py, h: Math.round(15 + rand() * 14 + (depth < 0.5 ? 3 : 0)), kind: shrub ? "shrub" : "pine" });
    }
  }
  return (spotted = spots.sort((p, q) => p.y - q.y));
}

function* scatterTrees(r: Raster): Generator<void, void, void> {
  const spots = yield* treeSpots();
  for (const [i, s] of spots.entries()) {
    if (s.kind === "pine") paintPineShadow(r, s.x, s.y, s.h);
    if (i % 80 === 79) yield;
  }
  yield;
  for (const [i, s] of spots.entries()) {
    if (i % 20 === 19) yield;
    const z = terrainAt(s.x, s.y).z;
    if (s.kind === "pine") paintPine(r, s.x, s.y, z, s.h, Math.floor(hash2(s.x, s.y, 7) * 1000));
    else paintShrub(r, s.x, s.y, z, 3 + Math.floor(hash2(s.x, s.y, 9) * 3));
  }
}

/** Boulders along the beaches and the sea's own rocks. */
function* scatterBoulders(r: Raster): Generator<void, void, void> {
  const rand = random(777);
  for (let i = 0; i < 2000; i++) {
    if (i % 250 === 249) yield;
    const x = ISLAND_BOX.x + Math.floor(rand() * ISLAND_BOX.width);
    const y = ISLAND_BOX.y + Math.floor(rand() * ISLAND_BOX.height);
    const t = terrainAt(x, y);
    if (t.material !== MATERIAL.sand) continue;
    if (terrainAt(x, y + 4).z >= 0 && terrainAt(x - 6, y + 3).z >= 0 && terrainAt(x + 6, y + 3).z >= 0) continue; // not at the water's edge
    if (rand() < 0.5) continue;
    paintBoulder(r, x, y, t.z, 4 + Math.floor(rand() * 6), i);
  }
  for (const rock of SEA_ROCKS) paintSeaStack(r, Math.round(rock.x), Math.round(rock.y + rock.ry), Math.round(rock.rx * 1.6), Math.round(rock.x));
  for (const stack of SEA_STACKS) paintSeaStack(r, stack.x, stack.y, stack.width, stack.x * 7 + stack.y);
}

function boatPicture(land: Raster, mooring: Mooring): BoatPicture {
  const origin = boatOrigin(mooring);
  const frames: Sprite[] = Array.from({ length: BOAT_FRAMES }, (_, f) => {
    const r = paintBoat(mooring, f);
    return { x: origin.x, y: origin.y, width: BOAT_BOX.width, height: BOAT_BOX.height, pixels: r.colour };
  });
  const front = new Uint8Array(BOAT_BOX.width * BOAT_BOX.height);
  for (let j = 0; j < BOAT_BOX.height; j++) {
    for (let i = 0; i < BOAT_BOX.width; i++) {
      const x = origin.x + i, y = origin.y + j;
      if (land.depthOf(x, y) > mooring.y + 1 && land.get(x, y) !== CLEAR) front[j * BOAT_BOX.width + i] = land.get(x, y) === PANE ? PAPER : land.get(x, y);
    }
  }
  return { mooring, frames, front: { x: origin.x, y: origin.y, width: BOAT_BOX.width, height: BOAT_BOX.height, pixels: front } };
}
