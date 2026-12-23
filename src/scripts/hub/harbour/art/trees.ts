// Pines and shrubs, drawn for each theme at once (raster.ts byTheme), since the two themes swap paper and
// ink and a wood must read in both.
// - Light theme (ink on paper): an engraved cone. An ink rim down its left slope, a checker on its left
//   half, each tier's skirt inked on the left, the right half left as paper; the forest floor is plain.
// - Dark theme (a moonlit night): the cone is a dark silhouette standing on the moonlit forest floor (an
//   even light dither, terrain.ts), closed by a thin moonlit outline on both slopes so each cone reads
//   on its own even where the woods are thick. Its left half catches the moon (a checker fading towards
//   the trunk line, the left of each skirt lit); its right half is solid shadow, and it throws a short
//   shadow across the floor to the lower right (paintPineShadow), painted before any tree stands on it.
// Forests are scattered by the world painter (paint-world.ts) where the ground is grass or scrub and no
// house or street stands.

import { dithered } from "../dither";
import { forestDepth, terrainAt } from "../world";
import { hash2 } from "./noise";
import { DARK, INK, LIGHT, PAPER, byTheme, type Raster } from "./raster";

/** Where the moonlit forest floor ends (terrain.ts reads it too). */
export const FLOOR_EDGE = 1.15;

/** A pine whose trunk stands on ground point (x, ground) at height z: `height` pixels tall. */
export function paintPine(r: Raster, x: number, ground: number, z: number, height: number, seed: number): void {
  r.depthAt = ground + 0.1;
  const y = ground - z;
  const tiers = height >= 24 ? 5 : height >= 17 ? 4 : 3;
  const crown = height - 3; // the trunk shows 3 px under the lowest skirt
  const tierHeight = Math.ceil(crown / (tiers * 0.7 + 0.3));
  const top = y - height;
  const alone = forestDepth(x, ground) >= FLOOR_EDGE; // no lit floor behind it
  const halfAt = (row: number): { half: number; skirt: boolean } => {
    // Rows from the top of the crown; the widest tier wins.
    let half = -1, skirt = false;
    for (let t = 0; t < tiers; t++) {
      const start = Math.round(t * tierHeight * 0.7);
      const k = row - start;
      if (k < 0 || k >= tierHeight) continue;
      const w = (1.2 + t * 0.8 + (hash2(seed, t, 89) - 0.5) * 0.7) * ((k + 1) / tierHeight) * 2.6;
      if (w > half) {
        half = w;
        skirt = k === tierHeight - 1;
      }
    }
    return { half, skirt };
  };
  for (let row = 0; row < crown; row++) {
    const { half, skirt } = halfAt(row);
    if (half < 0) continue;
    const py = top + row;
    const reach = Math.max(0, Math.round(half));
    for (let dx = -reach; dx <= reach; dx++) {
      const px = x + dx;
      const side = reach === 0 ? 0 : dx / reach; // −1 left (lit) … 1 right
      const rim = dx === -reach, end = dx === reach;
      // Light theme: the engraved cone.
      let light: boolean;
      if (rim) light = true;
      else if (end) light = row === 0 || skirt;
      else if (skirt) light = side < 0;
      else light = side < 0 && dithered(px, py, side < -0.5 ? 0.5 : 0.25);
      // Dark theme: a silhouette lit on its left.
      let dark: boolean;
      if (row === 0 || rim) dark = true;
      else if (end) dark = true; // the shadow side's edge: a thin moonlit outline closes the silhouette
      else if (skirt) dark = side < -0.2;
      else if (side < -0.45) dark = dithered(px, py, 0.5);
      else if (side < -0.05) dark = dithered(px, py, 0.125);
      else dark = false;
      r.put(px, py, byTheme(dark, light));
      // A skirt's needles hang a pixel below it, every other pixel.
      if (skirt && (px & 1) === 0 && Math.abs(dx) > 1) r.put(px, py + 1, byTheme(dark && side < -0.2, light && side < 0));
    }
  }
  // The trunk: ink in the light theme, a dark stem against the lit floor in the dark one.
  for (let j = y - 3; j <= y; j++) r.put(x, j, alone ? INK : DARK);
  if (height >= 24) for (let j = y - 2; j <= y; j++) r.put(x + 1, j, alone ? INK : DARK);
}

/**
 * A pine's shadow on the moonlit floor, thrown to the lower right (the moon is up on the left): the
 * floor's moonlight is taken away there, in the dark theme only. Paint every shadow before the trees, so
 * a tree in front covers it; only bare forest floor is touched (a house or a wall keeps its pixels).
 */
export function paintPineShadow(r: Raster, x: number, ground: number, height: number): void {
  const z = terrainAt(x, ground).z;
  const length = Math.max(4, Math.round(height * 0.7));
  for (let t = 0; t <= length; t++) {
    const half = Math.max(0, Math.round(3.6 * (1 - t / length)));
    const gx = x + t, gy = ground + Math.round(t * 0.4);
    for (let j = -half; j <= Math.ceil(half / 2); j++) {
      const sy = gy + j;
      if (terrainAt(gx, sy).z !== z) continue;
      const px = gx, py = sy - z;
      if (Math.abs(r.depthOf(px, py) - sy) > 0.01) continue; // not this floor's top face
      const c = r.get(px, py);
      const i = (py - r.top) * r.width + (px - r.left);
      if (c === LIGHT) r.colour[i] = PAPER;
      else if (c === INK) r.colour[i] = DARK;
    }
  }
}

/** A round shrub on ground point (x, ground) at height z: dark with a moonlit left rim in the dark theme. */
export function paintShrub(r: Raster, x: number, ground: number, z: number, size: number): void {
  r.depthAt = ground + 0.05;
  const y = ground - z;
  const rx = size, ry = Math.max(1, Math.round(size * 0.7));
  for (let j = -ry * 2; j <= 0; j++) {
    for (let i = -rx; i <= rx; i++) {
      const dx = i / rx, dy = (j + ry) / ry;
      if (dx * dx + dy * dy > 1) continue;
      const px = x + i, py = y + j;
      const edge = dx * dx + dy * dy > 0.55;
      const light = (edge && dx < 0.2) || (dx < 0 && dithered(px, py, 0.35));
      const dark = (edge && dx < -0.1 && dy < 0.6) || (dx < -0.3 && dithered(px, py, 0.5));
      r.put(px, py, byTheme(dark, light));
    }
  }
}
