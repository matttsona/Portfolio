// The island's ground: beaches, the town's terraces, the hill, the summit, streets, stairs, the quay and
// the rocks in the sea, cast pixel by pixel from the world's height field (world.ts). Each picture pixel
// follows its view ray back and down until it meets the ground: a top face (textured by its material)
// or a wall (rock, masonry, sand or stone blocks, lit on the left by the moon, in shadow on the right).
// Then the rims: ink along every edge a terrace drops from, along the waterline, and a broken line of
// foam in the water at the foot of every shore.

import type { Box } from "../iso";
import { dithered } from "../dither";
import { LEVEL, MATERIAL, forestDepth, inTown, terrainAt, type Material } from "../world";
import { hash2, valueNoise } from "./noise";
import { INK, PAPER, byTheme, type Raster } from "./raster";
import { FLOOR_EDGE } from "./trees";

const TOP = 1;
/** A wall facing +b, in GroundHits.kind. */
export const LEFT_WALL = 2;
const LEFT = LEFT_WALL; // a wall facing +b (down-left): towards the moon
const RIGHT = 3; // a wall facing +a (down-right): in shadow
const MAX_Z = LEVEL.summit + 3;

/** Per picture pixel: what the ray met, for the rims and for the scene's sky/sea/land map. */
export interface GroundHits {
  box: Box;
  kind: Uint8Array;
  level: Int16Array;
  /** The row of the ground each pixel shows, from the box's top. */
  ground: Int16Array;
  /** The height field: a row of box.width for each row of ground from the box's top (−1: water). */
  heights: Int16Array;
}

/**
 * Paints the terrain, a band of rows at a time: a generator that pauses (yields) between bands, so the
 * scene can spread the work over several short tasks (scene.ts).
 */
export function* paintTerrain(raster: Raster, box: Box): Generator<void, GroundHits, void> {
  const { x: bx, y: by, width: bw, height: bh } = box;
  // The height field over the box, deep enough below it for the tallest column in its last row.
  const fieldRows = bh + MAX_Z + 2;
  const heights = new Int16Array(bw * fieldRows);
  const materials = new Uint8Array(bw * fieldRows);
  for (let j = 0; j < fieldRows; j++) {
    if (j % 2 === 1) yield;
    for (let i = 0; i < bw; i++) {
      const t = terrainAt(bx + i, by + j);
      heights[j * bw + i] = t.z;
      materials[j * bw + i] = t.material;
    }
  }
  const heightAt = (i: number, j: number) => (i < 0 || i >= bw || j < 0 || j >= fieldRows ? -1 : heights[j * bw + i]);

  const kind = new Uint8Array(bw * bh);
  const level = new Int16Array(bw * bh).fill(-1);
  const ground = new Int16Array(bw * bh);
  const material = new Uint8Array(bw * bh);
  for (let j = 0; j < bh; j++) {
    if (j % 2 === 1) yield;
    for (let i = 0; i < bw; i++) {
      for (let z = MAX_Z; z >= 0; z--) {
        const g = j + z;
        const h = heightAt(i, g);
        if (h < z) continue;
        const p = j * bw + i;
        level[p] = h;
        ground[p] = g;
        material[p] = materials[g * bw + i];
        if (h === z) kind[p] = TOP;
        else {
          // A wall: it faces whichever way the ground in front of it drops.
          const towardsA = heightAt(i + 2, g + 1) < z, towardsB = heightAt(i - 2, g + 1) < z;
          kind[p] = towardsA && !towardsB ? RIGHT : towardsB && !towardsA ? LEFT : heightAt(i - 2, g + 1) <= heightAt(i + 2, g + 1) ? LEFT : RIGHT;
          level[p] = z; // the wall's own height at this pixel, for its texture
        }
        break;
      }
    }
  }

  // Paint: each pixel at its ground depth.
  for (let j = 0; j < bh; j++) {
    if (j % 2 === 1) yield;
    for (let i = 0; i < bw; i++) {
      const p = j * bw + i;
      if (!kind[p]) continue;
      const x = bx + i, y = by + j, g = by + ground[p];
      raster.depthAt = g;
      const m = material[p] as Material;
      raster.put(x, y, kind[p] === TOP ? topShade(m, x, g, level[p]) : wallShade(m, kind[p] === LEFT, x, y, level[p], g));
    }
  }

  // Rims. A top pixel with a wall or nothing under it is an edge: ink. So is a wall's last row above
  // the water, and the foot of a wall where a lower terrace begins.
  const at = (i: number, j: number) => (i < 0 || j < 0 || i >= bw || j >= bh ? 0 : kind[j * bw + i]);
  for (let j = 0; j < bh; j++) {
    if (j % 2 === 1) yield;
    for (let i = 0; i < bw; i++) {
      const p = j * bw + i;
      const k = kind[p];
      if (!k) continue;
      const below = at(i, j + 1);
      const x = bx + i, y = by + j;
      raster.depthAt = by + ground[p] + 0.5;
      if (k === TOP && below !== TOP) raster.put(x, y, INK);
      else if (k !== TOP && below === 0) raster.put(x, y, INK);
      else if (k !== TOP && below === TOP && level[(j + 1) * bw + i] < level[p] - 1 && material[p] !== MATERIAL.steps) raster.put(x, y, dithered(x, y, 0.5) ? INK : PAPER);
      // The silhouette against the sky or the sea behind: a top pixel with nothing above it.
      else if (k === TOP && at(i, j - 1) === 0 && level[p] > LEVEL.beach) raster.put(x, y, INK);
    }
  }

  // Foam: a broken line in the water just under every waterline, a fainter one below it and, where the
  // water is open, a last few flecks further out.
  for (let j = 0; j < bh - 6; j++) {
    if (j % 2 === 1) yield;
    for (let i = 0; i < bw; i++) {
      if (at(i, j) === 0 || at(i, j + 1) !== 0) continue;
      const x = bx + i, y = by + j;
      raster.depthAt = y;
      if (hash2(x >> 1, y, 31) < 0.72) raster.put(x, y + 1, INK);
      if (at(i, j + 2) === 0 && hash2(x >> 2, y, 37) < 0.4) raster.put(x, y + 3, INK);
      if (at(i, j + 4) === 0 && hash2(x >> 1, y, 43) < 0.12) raster.put(x, y + 5, INK);
    }
  }
  return { box, kind, level, ground, heights };
}

/** Ground coordinates doubled, so both are whole numbers: lines along the iso axes. */
const axisA = (x: number, g: number) => 2 * g + x;
const axisB = (x: number, g: number) => 2 * g - x;
const mod = (n: number, m: number) => ((n % m) + m) % m;

function topShade(m: Material, x: number, g: number, z: number): number {
  // The forest floor. Dark theme: moonlit, an even light dither (fading out at the wood's edge) that the
  // pines stand on as dark silhouettes. Light theme: plain paper with a fallen needle here and there, so
  // the inked pines stand out on it.
  if (m === MATERIAL.grass || m === MATERIAL.scrub) {
    const depth = forestDepth(x, g);
    if (depth < FLOOR_EDGE) {
      const moonlit = dithered(x, g, 0.375 * Math.min(1, (FLOOR_EDGE - depth) / 0.4));
      return byTheme(moonlit, hash2(x, g, 13) < 0.006);
    }
  }
  switch (m) {
    case MATERIAL.sand: {
      // Fine grains, wet sand darker by the water, and ripples along the shore.
      const wet = z <= LEVEL.beach && valueNoise(x, g, 9, 6) > 0.62;
      if (dithered(x, g, wet ? 0.14 : 1 / 16)) return INK;
      return mod(axisA(x, g) + Math.round(valueNoise(x, g, 10, 4) * 8), 14) === 0 && hash2(x, g, 5) < 0.4 ? INK : PAPER;
    }
    case MATERIAL.grass: {
      // Dark turf: a sparse even grain and the odd tuft (a pixel with two at its feet).
      if (dithered(x, g, 1 / 40)) return INK;
      return hash2(x, g, 11) < 0.012 || hash2(x - 1, g - 1, 11) < 0.012 || hash2(x + 1, g - 1, 11) < 0.012 ? INK : PAPER;
    }
    case MATERIAL.scrub: {
      // Clumps of heather: a denser dither in each, a dark pixel at its foot.
      const clump = valueNoise(x, g * 2, 13, 13);
      if (clump > 0.7 && hash2(x, g, 17) < 0.08) return INK;
      return dithered(x, g, 0.03 + clump * clump * 0.16) ? INK : PAPER;
    }
    case MATERIAL.rock: {
      // Slabs and pits: a coarse grain, with a crack now and then along the slope.
      const n = valueNoise(x, g * 2, 7, 19);
      if (mod(axisB(x, g) + Math.round(valueNoise(x, g, 12, 29) * 20), 23) === 0 && n > 0.45) return INK;
      if (z >= LEVEL.summit) return dithered(x, g, 0.06 + n * 0.06) ? INK : PAPER;
      return dithered(x, g, 0.08 + n * 0.2) ? INK : PAPER;
    }
    case MATERIAL.street: {
      // Cobbles: joints along both axes every 4 ground units, a few missing.
      const a = mod(axisA(x, g), 8), b = mod(axisB(x, g), 8);
      return (a === 0 || b === 0) && hash2(x, g, 23) < 0.5 ? INK : PAPER;
    }
    case MATERIAL.plaza: {
      // Flags in a grid, a round well-cover of joints at every fourth.
      const a = mod(axisA(x, g), 16), b = mod(axisB(x, g), 16);
      return a === 0 || b === 0 || (a === 8 && b === 8) ? INK : dithered(x, g, 0.04) ? INK : PAPER;
    }
    case MATERIAL.quay: {
      // Big slabs: joints along the quay every 12 units, across every 24, a few cracked.
      const a = mod(axisA(x, g), 24), b = mod(axisB(x, g), 48);
      if (a === 0 || (b === 0 && hash2(Math.floor(axisA(x, g) / 24), 0, 41) < 0.8)) return INK;
      return hash2(Math.floor(axisA(x, g) / 24), Math.floor(axisB(x, g) / 48), 43) < 0.2 && mod(axisA(x, g) + axisB(x, g), 31) === 0 ? INK : PAPER;
    }
    case MATERIAL.steps:
      // Treads: a lit nosing and a dark riser line on each step.
      return mod(axisA(x, g), 6) === 0 ? INK : dithered(x, g, 0.1) ? INK : PAPER;
    case MATERIAL.garden: {
      // Vegetable rows along +a: a furrow, then a row of plants.
      const row = mod(axisB(x, g), 8);
      if (row === 0) return hash2(x, g, 47) < 0.8 ? INK : PAPER;
      if (row === 4) return mod(axisA(x, g), 6) < 3 ? INK : PAPER;
      return row === 3 && mod(axisA(x, g), 6) === 1 ? INK : PAPER;
    }
    default:
      return PAPER;
  }
}

function wallShade(m: Material, lit: boolean, x: number, y: number, z: number, g: number): number {
  switch (m) {
    case MATERIAL.quay: {
      // Dressed stone: courses every 4 rows, staggered joints every 8, a weed line at the foot.
      const course = mod(y + 1, 4) === 0;
      const joint = mod(x + (mod(Math.floor((y + 1) / 4), 2) ? 4 : 0), 8) === 0;
      if (lit) return course || joint ? INK : mod(y + 1, 4) === 1 ? PAPER : dithered(x, y, 0.12) ? INK : PAPER;
      return course && dithered(x, y, 0.5) ? INK : PAPER;
    }
    case MATERIAL.steps:
      return lit ? (dithered(x, y, 0.5) ? INK : PAPER) : dithered(x, y, 0.12) ? INK : PAPER;
    case MATERIAL.sand:
      return lit ? (dithered(x, y, 0.3) ? INK : PAPER) : dithered(x, y, 0.06) ? INK : PAPER;
    case MATERIAL.grass:
    case MATERIAL.street:
    case MATERIAL.plaza:
    case MATERIAL.garden: {
      // Town terraces (within the town): rough stone in courses of 4 rows, the joints irregular, a
      // stone here and there darker.
      if (!inTown(x, g)) return wallShade(MATERIAL.rock, lit, x, y, z, g);
      const row = Math.floor((y + z) / 4);
      const course = mod(y + z, 4) === 0;
      const joint = mod(x + Math.floor(hash2(row, 0, 53) * 9), 9) === 0;
      if (lit) return course || joint ? INK : hash2(Math.floor((x + Math.floor(hash2(row, 0, 53) * 9)) / 9), row, 57) < 0.18 && dithered(x, y, 0.5) ? INK : PAPER;
      return course && dithered(x, y, 0.5) ? INK : PAPER;
    }
    default: {
      // Rock: cracks running down, denser in the light, and a ledge every few rows.
      const crack = valueNoise(x * 2, y * 0.3 + g * 0.15, 6, 59);
      if (lit && crack > 0.78 && hash2(x, Math.floor(y / 2), 61) < 0.7) return INK;
      const ledge = mod(y + Math.round(valueNoise(x, g, 16, 67) * 6), 7) === 0;
      const level = lit ? 0.16 + crack * 0.36 + (ledge ? 0.3 : 0) : 0.03 + crack * 0.12;
      return dithered(x, y, level) ? INK : PAPER;
    }
  }
}
