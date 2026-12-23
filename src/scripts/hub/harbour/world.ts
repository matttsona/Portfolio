// The harbour's fixed world (pure data and functions, no DOM): a small island town at night, seen in 2:1
// iso. Everything is laid out in world pixels ("screen-ground" coordinates, iso.ts): x to the right, y
// down, a ground point at height 0 landing on (x, y). The world is WORLD wide and high; above HORIZON is
// the sky (the backdrop, where the stars are), below it the sea, and the island lies on the sea well
// below the horizon, so a band of far sea runs between them.
//
// The plan, in ground units (a runs down-right, b down-left): the harbour basin opens to the front
// right, closed by a breakwater whose head carries the lighthouse; the quay runs along +b with the pier
// out into the basin; rows of houses step back from the quay and up the hill (towards −a), where the
// observatory stands on the summit; pines cover the west and the hill's flanks; beaches and rocks ring
// the rest. Ids name every place a project can live: stars (manifests), building lots (projects) and
// moorings (experiments).
//
// The town is drawn on a plan (the numbers below, in plan units) that the world shows PLAN_SCALE pixels a
// unit, shifted by (PLAN_X, PLAN_Y): the art is finer than the plan, so every painter has more pixels for
// the same house, rock or wave. Ground extents are rounded to even world units, so every corner of a
// footprint is a whole pixel and its edges are clean 2:1 steps.

import { groundToScreen, type Box, type Framing, type Point } from "./iso";
import { fbm, valueNoise } from "./art/noise";

export const WORLD = { width: 2448, height: 1110 } as const;

const PLAN_SCALE = 1.5;
const PLAN_X = 264;
const PLAN_Y = 30;
const even = (n: number) => 2 * Math.round(n / 2);
/** World px of a plan point (screen coordinates). */
const worldX = (u: number) => Math.round(u * PLAN_SCALE + PLAN_X);
const worldY = (v: number) => Math.round(v * PLAN_SCALE + PLAN_Y);
/** World ground units of plan ground units: even, so corners are whole pixels. */
const worldA = (a: number) => even(a * PLAN_SCALE + PLAN_Y + PLAN_X / 2);
const worldB = (b: number) => even(b * PLAN_SCALE + PLAN_Y - PLAN_X / 2);
const span = (d: number) => even(d * PLAN_SCALE);
const tall = (h: number) => Math.round(h * PLAN_SCALE);
/** A world point in plan units. */
const planOf = (x: number, y: number): Point => ({ x: (x - PLAN_X) / PLAN_SCALE, y: (y - PLAN_Y) / PLAN_SCALE });

/** The sea's far edge, where the sky starts: well above the island's far shore and its summit. */
export const HORIZON = 352;

/**
 * What every camera must show across: the manifest stars, the observatory, the town, the harbour and the
 * lighthouse (a view narrower than it pans). Its top is the stars', kept by a view too short for the
 * whole picture.
 */
export const FOCUS: Box = { x: 846, y: 140, width: 762, height: 570 };
/** The fewest rows a view may hold before its unit goes finer: the sky's share over the town's front. */
export const MIN_ROWS = 574;
/** The share of a view's height above the horizon: the sky (the owner's revision: more sky). */
export const SKY_SHARE = 0.38;
export const FRAMING: Framing = { focus: FOCUS, minRows: MIN_ROWS, horizon: HORIZON, sky: SKY_SHARE };

/** Heights (world pixels) of the island's levels; PLAN_LEVEL is the same in plan units. */
const PLAN_LEVEL = { beach: 2, quay: 4, town: 10, upper: 20, summit: 36 } as const;
export const LEVEL = { beach: tall(2), quay: tall(4), town: tall(10), upper: tall(20), summit: tall(36) } as const;

/** Ground materials: what a top face is made of. */
export const MATERIAL = {
  water: 0,
  sand: 1,
  grass: 2,
  rock: 3,
  street: 4,
  quay: 5,
  plaza: 6,
  steps: 7,
  scrub: 8,
  garden: 9,
} as const;
export type Material = (typeof MATERIAL)[keyof typeof MATERIAL];

export interface Ellipse {
  x: number;
  y: number;
  rx: number;
  ry: number;
}

/** A ground-aligned rectangle: its back corner (x, y) and its extents along the iso axes +a and +b. */
export interface IsoRect {
  x: number;
  y: number;
  a: number;
  b: number;
}

/** A plan iso rectangle from plan ground coordinates: back corner (a, b), extents da and db. */
function planRect(a: number, b: number, da: number, db: number): IsoRect {
  const p = groundToScreen(a, b);
  return { x: p.x, y: p.y, a: da, b: db };
}

/** The same rectangle in the world. */
function rect(a: number, b: number, da: number, db: number): IsoRect {
  const p = groundToScreen(worldA(a), worldB(b));
  return { x: p.x, y: p.y, a: span(da), b: span(db) };
}

/** Ground coordinates of a world point at z = 0. */
export function groundOf(x: number, y: number): { a: number; b: number } {
  return { a: y + x / 2, b: y - x / 2 };
}

/** Position of (x, y) inside an iso rectangle, in ground units from its back corner. */
export function isoLocal(r: IsoRect, x: number, y: number): { a: number; b: number } {
  const dx = x - r.x, dy = y - r.y;
  return { a: dy + dx / 2, b: dy - dx / 2 };
}

export function inIsoRect(r: IsoRect, x: number, y: number): boolean {
  const { a, b } = isoLocal(r, x, y);
  return a >= 0 && a < r.a && b >= 0 && b < r.b;
}

/** The front corner of an iso rectangle (largest a and b), where its two visible walls meet. */
export function frontCorner(r: IsoRect): Point {
  return { x: r.x + r.a - r.b, y: r.y + (r.a + r.b) / 2 };
}

const reach = (e: Ellipse, x: number, y: number) => ((x - e.x) / e.rx) ** 2 + ((y - e.y) / e.ry) ** 2;

// --- The island (plan units) -------------------------------------------------------------------------

/** The island's body: a field above 0 is land. */
const ISLAND: Ellipse[] = [
  { x: 632, y: 364, rx: 196, ry: 64 },
  { x: 610, y: 316, rx: 136, ry: 42 },
  { x: 476, y: 388, rx: 76, ry: 44 },
  { x: 700, y: 410, rx: 90, ry: 40 },
];

/** The harbour, in plan ground units: the quay's front wall at a = QUAY_A, the basin beyond it. */
const QUAY_A = 774;
const BASIN_B: [number, number] = [8, 112];
const PLAN_QUAY = planRect(QUAY_A - 14, BASIN_B[0], 14, BASIN_B[1] - BASIN_B[0]);
const PLAN_BREAKWATER = planRect(QUAY_A - 14, BASIN_B[0] - 12, 106, 12);
/** The quay: a strip of stone along the wall (world). */
export const QUAY: IsoRect = rect(QUAY_A - 14, BASIN_B[0], 14, BASIN_B[1] - BASIN_B[0]);
/** The pier: a wooden deck on posts, out from the quay into the basin along +a (world). */
export const PIER: IsoRect & { z: number } = { ...rect(QUAY_A, 58, 46, 8), z: LEVEL.quay };

/** The hill and the summit the observatory stands on. */
const HILL: Ellipse = { x: 596, y: 314, rx: 124, ry: 40 };
const SUMMIT: Ellipse = { x: 588, y: 300, rx: 44, ry: 15 };
/** The town's upper terrace: up the hill from a = UPPER_A, a straight retaining wall. */
const UPPER_A = 712;

/** Streets: stone, at their level. */
const STREETS: IsoRect[] = [
  // Behind the waterfront houses, along the quay.
  planRect(734, 6, 8, 108),
  // Across the town towards the west, by the chapel.
  planRect(690, 104, 48, 8),
  // Along the upper terrace.
  planRect(684, 2, 8, 72),
];
/** The little square in front of the chapel. */
const PLAZA: IsoRect = planRect(734, 104, 10, 18);

/** Stairs: a strip whose height climbs from `from` (at its back edge) to `to` (at its front) along `axis`. */
interface Stair extends IsoRect {
  axis: "a" | "b";
  from: number;
  to: number;
}
const STAIRS: Stair[] = [
  // The quay up to the waterfront street, between houses.
  { ...planRect(742, 40, 18, 6), axis: "a", from: PLAN_LEVEL.town, to: PLAN_LEVEL.quay },
  // The town up to the upper terrace.
  { ...planRect(696, 84, 16, 8), axis: "a", from: PLAN_LEVEL.upper, to: PLAN_LEVEL.town },
  // The upper terrace up to the summit.
  { ...planRect(616, 14, 24, 6), axis: "a", from: PLAN_LEVEL.summit, to: PLAN_LEVEL.upper },
];

/** The lighthouse's rock, at the breakwater's head. */
const PLAN_HEAD = groundToScreen(QUAY_A + 84, BASIN_B[0] - 6);
const LIGHTHOUSE_ROCK: Ellipse = { x: PLAN_HEAD.x, y: PLAN_HEAD.y + 1, rx: 15, ry: 8 };

/** Rocks standing in the sea around the island: a few low stacks. */
const PLAN_SEA_ROCKS: Ellipse[] = [
  { x: 404, y: 404, rx: 7, ry: 4 },
  { x: 416, y: 414, rx: 4, ry: 3 },
  { x: 880, y: 404, rx: 5, ry: 3 },
  { x: 476, y: 440, rx: 5, ry: 3 },
  { x: 788, y: 330, rx: 5, ry: 3 },
];

export interface Terrain {
  /** Height of the top face, or −1 for water. */
  z: number;
  material: Material;
}

/**
 * The island's field at a plan point (u, v), world point (x, y): above 0 is land. Noise makes the coast
 * ragged: the plan's broad bays and capes, and at the world's own scale a finer fretting of the shore.
 */
function landField(u: number, v: number, x: number, y: number): number {
  let field = -Infinity;
  for (const blob of ISLAND) field = Math.max(field, 1 - reach(blob, u, v));
  if (field < -0.4) return field; // open water: no noise can lift it
  return field + (fbm(u, v * 2, 28, 3) - 0.5) * 0.34 + (valueNoise(x, y * 2, 5, 91) - 0.5) * 0.07;
}

const inBasin = (a: number, b: number) => a >= QUAY_A && b >= BASIN_B[0] && b < BASIN_B[1] + 30;

/** What the ground is at a world point (screen-ground coordinates, z = 0). */
export function terrainAt(x: number, y: number): Terrain {
  const p = planOf(x, y);
  const t = planTerrain(p.x, p.y, x, y);
  return t.z < 0 ? t : { z: Math.round(t.z * PLAN_SCALE), material: t.material };
}

/** The same in plan units (u, v), heights in plan units too. */
function planTerrain(u: number, v: number, x: number, y: number): Terrain {
  if (inIsoRect(PLAN_BREAKWATER, u, v)) {
    const { a } = isoLocal(PLAN_BREAKWATER, u, v);
    // Its head widens into a round platform for the lighthouse.
    return { z: PLAN_LEVEL.quay, material: a > 92 ? MATERIAL.rock : MATERIAL.quay };
  }
  const head = reach(LIGHTHOUSE_ROCK, u, v);
  if (head < 1.3 && head + (valueNoise(u, v, 4, 5) - 0.5) * 0.4 < 1) return { z: PLAN_LEVEL.quay + 2, material: MATERIAL.rock };
  if (inIsoRect(PLAN_QUAY, u, v)) return { z: PLAN_LEVEL.quay, material: MATERIAL.quay };
  const { a, b } = groundOf(u, v);
  if (inBasin(a, b)) return rockAt(u, v);
  for (const stair of STAIRS) {
    if (!inIsoRect(stair, u, v)) continue;
    const local = isoLocal(stair, u, v);
    const t = stair.axis === "a" ? local.a / stair.a : local.b / stair.b;
    const z = stair.from + (stair.to - stair.from) * t;
    return { z: Math.round(z / 2) * 2, material: MATERIAL.steps };
  }
  const field = landField(u, v, x, y);
  if (field <= 0) return rockAt(u, v);
  if (reach(SUMMIT, u, v) < 1 + (valueNoise(u, v, 5, 9) - 0.5) * 0.25) return { z: PLAN_LEVEL.summit, material: MATERIAL.rock };
  const hill = reach(HILL, u, v) < 1 + (fbm(u, v * 2, 16, 11) - 0.5) * 0.45;
  const town = field > 0.22 + (valueNoise(u, v * 2, 10, 17) - 0.5) * 0.1;
  if (!town && !hill) return { z: PLAN_LEVEL.beach, material: MATERIAL.sand };
  // The upper terrace: the hill, and behind the town's straight retaining wall.
  if (hill || (a >= 650 && a < UPPER_A && b > -16 && b < 84)) {
    if (STREETS.some((s) => inIsoRect(s, u, v))) return { z: PLAN_LEVEL.upper, material: MATERIAL.street };
    return { z: PLAN_LEVEL.upper, material: a < UPPER_A - 30 || !hill ? MATERIAL.scrub : MATERIAL.grass };
  }
  if (inIsoRect(PLAZA, u, v)) return { z: PLAN_LEVEL.town, material: MATERIAL.plaza };
  if (STREETS.some((s) => inIsoRect(s, u, v))) return { z: PLAN_LEVEL.town, material: MATERIAL.street };
  if (a > 690 && a < 734 && b > 112 && b < 150) return { z: PLAN_LEVEL.town, material: MATERIAL.garden };
  return { z: PLAN_LEVEL.town, material: MATERIAL.grass };
}

function rockAt(u: number, v: number): Terrain {
  for (const rock of PLAN_SEA_ROCKS) {
    const near = reach(rock, u, v);
    if (near > 1.4) continue;
    const r = near + (valueNoise(u, v, 3, 21) - 0.5) * 0.6;
    if (r < 1) return { z: Math.round(2 + (1 - r) * Math.min(rock.rx, 8) * 0.8), material: MATERIAL.rock };
  }
  return { z: -1, material: MATERIAL.water };
}

/** Whether a world ground point lies within the town's terraces (their walls are masonry, not rock). */
export function inTown(x: number, y: number): boolean {
  const p = planOf(x, y);
  const { a, b } = groundOf(p.x, p.y);
  return a >= 686 && b <= 126 && b >= -20;
}

/** The sea's own rocks, in world px, for the painters. */
export const SEA_ROCKS: Ellipse[] = PLAN_SEA_ROCKS.map((r) => ({ x: worldX(r.x), y: worldY(r.y), rx: r.rx * PLAN_SCALE, ry: r.ry * PLAN_SCALE }));

/** Stacks standing alone in the open sea, out of the island's reach: their foot (x, y) and width. */
export const SEA_STACKS: (Point & { width: number })[] = [
  { x: 1012, y: 524, width: 20 },
  { x: 1030, y: 530, width: 9 },
  { x: 238, y: 474, width: 24 },
  { x: 220, y: 480, width: 8 },
  { x: 1122, y: 344, width: 14 },
  { x: 328, y: 302, width: 10 },
  { x: 150, y: 600, width: 16 },
  { x: 1180, y: 610, width: 12 },
  { x: 1086, y: 420, width: 7 },
  // Out past the old edges of the plan, for the widest views.
  { x: -40, y: 420, width: 18 },
  { x: 1380, y: 470, width: 15 },
].map((s) => ({ x: worldX(s.x), y: worldY(s.y), width: Math.round(s.width * PLAN_SCALE) }));

/** The island's bounding box in world pixels, generous: the painters scan only this. */
export const ISLAND_BOX: Box = { x: worldX(300), y: worldY(256), width: tall(640), height: tall(230) };

// --- Structures (world px) --------------------------------------------------------------------------

/** The observatory: the drum's centre on the summit. */
export const OBSERVATORY = { x: worldX(588), y: worldY(302), z: LEVEL.summit } as const;

/** The lighthouse: the tower's base on the breakwater's head. */
const HEAD = groundToScreen(worldA(QUAY_A + 84), worldB(BASIN_B[0] - 6));
export const LIGHTHOUSE = { x: Math.round(HEAD.x), y: Math.round(HEAD.y), z: tall(PLAN_LEVEL.quay + 2) } as const;

/**
 * The lighthouse's beam on the sea (ground units): its half-opening, its reach (past the frame
 * towards the open sea: the map goes on outside it), the pose it rests in
 * (out to sea, towards the viewer) and the seconds a full turn takes.
 */
export const LIGHTHOUSE_BEAM = { spread: 0.2, reach: 3200, rest: 1.9, turn: 20 } as const;
/** The observatory's light on the sky (world px): the radius of the pool where it points. */
export const OBSERVATORY_POOL = 34;

export type HouseVariant = "cottage" | "house" | "tall" | "tower" | "shed" | "chapel";

/** A building lot: where a house stands (its footprint is the iso rectangle), and how it looks. */
export interface Lot extends IsoRect {
  id: string;
  variant: HouseVariant;
  /** Which axis the roof ridge runs along. */
  ridge: "a" | "b";
  /** Walls' height above the ground, world pixels. */
  height: number;
}

/** A lot from plan ground coordinates (back corner a, b; extents da, db; walls h plan units tall). */
const lot = (id: string, a: number, b: number, da: number, db: number, variant: HouseVariant, ridge: "a" | "b", h: number): Lot => ({ id, ...rect(a, b, da, db), variant, ridge, height: tall(h) });

/** The town's houses. Ids are stable: a project keeps its house. */
export const LOTS: Lot[] = [
  // The waterfront: houses facing the quay, an alley with stairs between the second and third.
  lot("porto-1", 744, 8, 12, 14, "tall", "a", 18),
  lot("porto-2", 744, 24, 12, 14, "house", "a", 14),
  lot("porto-3", 744, 48, 12, 12, "tall", "a", 20),
  lot("porto-4", 744, 62, 12, 14, "house", "a", 13),
  lot("porto-5", 744, 80, 12, 14, "house", "a", 15),
  lot("porto-6", 744, 96, 12, 12, "cottage", "a", 10),
  // The second row, behind the street, with the bell tower.
  lot("borgo-1", 718, 6, 12, 14, "house", "a", 14),
  lot("borgo-2", 718, 22, 12, 12, "tower", "a", 28),
  lot("borgo-3", 718, 36, 12, 14, "house", "a", 13),
  lot("borgo-4", 718, 54, 12, 12, "cottage", "a", 10),
  lot("borgo-5", 718, 68, 12, 14, "tall", "a", 17),
  // The chapel at the west end of the cross street, over the gardens.
  lot("chiesa", 698, 112, 16, 14, "chapel", "b", 14),
  // The upper terrace.
  lot("alto-1", 694, 4, 12, 12, "cottage", "a", 10),
  lot("alto-2", 694, 20, 12, 14, "house", "a", 13),
  lot("alto-3", 694, 38, 12, 12, "cottage", "a", 10),
  lot("alto-4", 694, 56, 12, 14, "house", "a", 12),
  // Out west, by the gardens above the beach.
  lot("orti-1", 680, 114, 12, 12, "cottage", "b", 9),
  // On the breakwater: the keeper's store.
  lot("faro", 808, -4, 14, 8, "shed", "a", 7),
];

/** Where the pines grow (plan units), and how thick: woods west, on the hill's flanks, behind the town. */
const FORESTS: (Ellipse & { density: number })[] = [
  { x: 470, y: 376, rx: 62, ry: 30, density: 0.9 },
  { x: 520, y: 320, rx: 62, ry: 22, density: 0.85 },
  { x: 664, y: 318, rx: 50, ry: 16, density: 0.8 },
  { x: 600, y: 280, rx: 110, ry: 12, density: 0.5 },
  { x: 560, y: 352, rx: 30, ry: 12, density: 0.6 },
];

/**
 * How deep in the woods a world ground point lies: under 1 inside a forest (its edge made ragged by
 * noise), 0 at a forest's heart. The tree scatter and the forest floor both read it.
 */
export function forestDepth(x: number, y: number): number {
  const p = planOf(x, y);
  const ragged = (fbm(p.x, p.y * 2, 14, 61) - 0.5) * 0.8;
  let depth = Infinity;
  for (const f of FORESTS) depth = Math.min(depth, reach(f, p.x, p.y) + ragged);
  return depth;
}

/** How thick the nearest wood is at a world ground point (0–1). */
export function forestDensity(x: number, y: number): number {
  const p = planOf(x, y);
  return FORESTS.reduce((best, f) => (reach(f, p.x, p.y) < reach(best, p.x, p.y) ? f : best)).density;
}

/** A star in the sky that a manifesto can live in. `size` grades the brightest few. */
export interface StarSlot {
  id: string;
  x: number;
  y: number;
  size: 1 | 2 | 3;
}

/** The named stars (world px): the two manifestos' and the free ones a future manifesto can take. */
export const STARS: StarSlot[] = [
  { id: "ai", x: 1014, y: 214, size: 3 },
  { id: "wetware", x: 1296, y: 198, size: 3 },
  { id: "polaris", x: 1160, y: 160, size: 2 },
  { id: "vega", x: 870, y: 262, size: 2 },
  { id: "deneb", x: 1438, y: 244, size: 2 },
  { id: "altair", x: 1572, y: 206, size: 2 },
];

/** Moorings in the harbour: where an experiment's boat lies (its bow along +a or +b). */
export interface Mooring {
  id: string;
  x: number;
  y: number;
  heading: "a" | "b";
  size: "dinghy" | "boat" | "sail";
}
const mooring = (id: string, a: number, b: number, heading: "a" | "b", size: Mooring["size"]): Mooring => ({ id, ...groundToScreen(worldA(a), worldB(b)), heading, size });
export const MOORINGS: Mooring[] = [
  mooring("ormeggio-1", 800, 44, "a", "boat"),
  mooring("ormeggio-2", 806, 80, "a", "sail"),
  mooring("ormeggio-3", 790, 100, "a", "dinghy"),
  mooring("ormeggio-4", 790, 22, "a", "dinghy"),
];

/** The moon, high to the left, and where its light lies on the water. */
export const MOON = { x: 800, y: 158, r: 16 } as const;

/** Street lamps: their foot on the ground (plan ground coordinates), the lamp `height` above it. */
const lamp = (a: number, b: number, height: number): Point & { height: number } => ({ ...groundToScreen(worldA(a), worldB(b)), height: tall(height) });
export const LANTERNS: (Point & { height: number })[] = [
  lamp(772, 24, 10),
  lamp(772, 56, 10),
  lamp(772, 106, 10),
  lamp(840, 4, 9),
  lamp(744, 44, 9),
  lamp(716, 100, 9),
  lamp(692, 40, 9),
];

/** Every id a project can be placed on. */
export function slotIds(): string[] {
  return [...STARS.map((s) => s.id), ...LOTS.map((l) => l.id), ...MOORINGS.map((m) => m.id)];
}

/** The ground point under the middle of a lot. */
export function lotCentre(l: Lot): Point {
  const g = groundOf(l.x, l.y);
  return groundToScreen(g.a + l.a / 2, g.b + l.b / 2);
}
