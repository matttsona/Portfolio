// The observatory on the summit: a round stone drum in courses with a cornice and an arched door, a
// dome lit from the moon's side with its ribs and panel seams, its slit with the shutters open and the
// telescope's tube in it, and a flat-roofed annex with a lit window, a railing and a ladder. Returns
// where the beam leaves the dome.

import type { Point } from "../iso";
import { dithered } from "../dither";
import { OBSERVATORY } from "../world";
import { hash2 } from "./noise";
import { INK, PANE, PAPER, polygon, type Raster } from "./raster";
import { corners, leftWall, rightWall, topFace } from "./shapes";
import type { PaintedWindow } from "./houses";

const R = 22; // the drum's and the dome's radius, pixels
const DRUM = 18; // the drum's height

/** Light from the upper left and towards the viewer. */
const LIGHT = (() => {
  const v = [-0.62, -0.55, 0.56];
  const n = Math.hypot(v[0], v[1], v[2]);
  return v.map((c) => c / n);
})();

export function paintObservatory(r: Raster, windows: PaintedWindow[]): Point {
  const cx = OBSERVATORY.x, cy = OBSERVATORY.y - OBSERVATORY.z;

  // The annex behind, to the right: a low box with a flat roof, a railing and a lit window.
  const annex = corners({ x: cx + 9, y: OBSERVATORY.y - 21, z: OBSERVATORY.z, a: 24, b: 16, h: 12 });
  r.depthAt = OBSERVATORY.y - 3;
  const aL = polygon(leftWall(annex)), aR = polygon(rightWall(annex)), aT = polygon(topFace(annex));
  r.fill(aR, (x, y) => (y % 4 === 0 && dithered(x, y, 0.5) ? INK : dithered(x, y, 0.05) ? INK : PAPER));
  r.fill(aL, (x, y) => (y % 4 === 0 ? PAPER : (x + (Math.floor(y / 4) % 2) * 3) % 6 === 0 ? PAPER : dithered(x, y, 0.55) ? INK : PAPER));
  r.fill(aT, (x, y) => (dithered(x, y, 0.1) ? INK : PAPER));
  r.outline(aR, INK, "lrb");
  r.outline(aL, INK, "lb");
  r.outline(aT, INK, "tlr");
  for (let i = 0; i <= 24; i += 3) for (let k = 2; k <= 3; k++) r.put(Math.round(annex.backTop.x + i), Math.round(annex.backTop.y + i / 2) - k, INK);
  for (let i = 0; i <= 24; i++) r.put(Math.round(annex.backTop.x + i), Math.round(annex.backTop.y + i / 2) - 4, INK);
  // Its window on the lit wall, framed, with a sill.
  const wx = Math.round(annex.left.x) + 8, wy = Math.round(annex.left.y) + 4 - 9;
  r.rect(wx - 1, wy - 1, 5, 7, () => INK);
  r.rect(wx, wy, 3, 5, () => PANE);
  r.rect(wx - 2, wy + 6, 7, 1, () => PAPER);
  windows.push({ x: wx, y: wy, width: 3, height: 5, owner: "observatory" });

  // The drum.
  r.depthAt = OBSERVATORY.y + R / 2;
  for (let dx = -R; dx < R; dx++) {
    const t = (dx + 0.5) / R;
    const bottom = Math.round(cy + (R / 2) * Math.sqrt(1 - t * t));
    const top = bottom - DRUM;
    const lit = 0.62 - (t + 1) * 0.29;
    for (let y = top; y <= bottom; y++) {
      const x = cx + dx;
      const k = y - top;
      let c: number;
      if (y === bottom || dx === -R || dx === R - 1) c = INK;
      else if (k === 2 || k === 3) c = t < 0.4 ? INK : dithered(x, y, 0.4) ? INK : PAPER; // cornice
      else if (k === 4) c = PAPER; // the cornice's shadow line
      else if (k > 5 && k % 4 === 1) c = t < 0.1 ? PAPER : dithered(x, y, 0.25) ? INK : PAPER; // courses
      else if (k > 5 && (x + (Math.floor((k - 2) / 4) % 2) * 3) % 7 === 0 && t < 0.3) c = PAPER; // joints
      else c = dithered(x, y, Math.max(0.03, lit)) ? INK : PAPER;
      r.put(x, y, c);
    }
  }
  // The door, front left: arched, its leaf in boards.
  for (let dx = -9; dx <= -4; dx++) {
    const t = (dx + 0.5) / R;
    const bottom = Math.round(cy + (R / 2) * Math.sqrt(1 - t * t));
    for (let k = 1; k <= 10; k++) {
      const arch = k === 10 && (dx === -9 || dx === -4);
      if (arch) continue;
      r.put(cx + dx, bottom - k, dx === -9 || dx === -4 || k === 10 || (k === 9 && (dx === -8 || dx === -5)) ? INK : dx === -6 ? INK : PAPER);
    }
  }

  // The dome: a half sphere on the drum, shaded by the moon, with ribs and the seams of its panels.
  const domeY = cy - DRUM;
  r.depthAt = OBSERVATORY.y + R / 2 + 0.1;
  for (let y = domeY - R; y <= domeY + R / 2; y++) {
    for (let x = cx - R; x < cx + R; x++) {
      const nx = (x + 0.5 - cx) / R;
      const ny = (y + 0.5 - domeY) / R;
      const below = y + 0.5 > domeY;
      // Above the rim: the sphere; below it: the front half of the rim's ellipse.
      if (below ? nx * nx + ((y + 0.5 - domeY) / (R / 2)) ** 2 > 1 : nx * nx + ny * ny > 1) continue;
      const nz = Math.sqrt(Math.max(0, 1 - nx * nx - (below ? 0 : ny * ny)));
      const light = Math.max(0, nx * LIGHT[0] + (below ? 0 : ny) * LIGHT[1] + nz * LIGHT[2]);
      let c = dithered(x, y, 0.05 + light * 0.66) ? INK : PAPER;
      // Ribs: meridians every 30°, seen as curves; seams: two parallels.
      const lon = Math.atan2(nx, nz);
      const lat = Math.asin(Math.max(-1, Math.min(1, -ny)));
      if (!below && Math.abs(((lon + Math.PI) % (Math.PI / 6)) - Math.PI / 12) < 0.035) c = light > 0.25 ? PAPER : INK;
      if (!below && (Math.abs(lat - 0.55) < 0.025 || Math.abs(lat - 1.05) < 0.03) && light > 0.15) c = PAPER;
      if (below && y === Math.round(domeY + (R / 2) * Math.sqrt(Math.max(0, 1 - nx * nx))) - 1) c = INK;
      r.put(x, y, c);
    }
  }
  // Its outline.
  for (let x = cx - R; x < cx + R; x++) {
    const nx = (x + 0.5 - cx) / R;
    const h = Math.round(R * Math.sqrt(Math.max(0, 1 - nx * nx)));
    r.put(x, domeY - h, INK);
  }
  // The slit, from the crown down towards the front left, its shutters open either side.
  for (let k = 0; k <= R + 3; k++) {
    const sx = Math.round(cx - 4 - k * 0.32);
    const sy = Math.round(domeY - R + 1 + k * 0.9);
    if (sy > domeY + 1) break;
    r.put(sx - 1, sy, PAPER);
    r.put(sx, sy, INK);
    for (let w = 1; w <= 4; w++) r.put(sx + w, sy, PAPER);
    r.put(sx + 5, sy, INK);
    r.put(sx + 6, sy, dithered(sx + 6, sy, 0.5) ? INK : PAPER);
  }
  // The tube, pointing up and left out of the slit: three pixels thick, a ring at its mouth.
  for (let w = 0; w < 3; w++) r.line(cx - 1 + w, domeY - R + 9, cx - 9 + w, domeY - R - 2, w === 1 ? PAPER : INK);
  r.put(cx - 10, domeY - R - 3, INK);
  r.put(cx - 9, domeY - R - 3, INK);
  r.put(cx - 7, domeY - R - 3, INK);
  r.put(cx - 8, domeY - R - 4, INK);
  // A few stones on the summit's rim.
  for (let i = 0; i < 10; i++) {
    const x = cx - 44 + Math.round(hash2(i, 3, 97) * 88);
    const y = OBSERVATORY.y - OBSERVATORY.z + 12 + Math.round(hash2(i, 5, 97) * 6);
    r.depthAt = y + OBSERVATORY.z;
    r.put(x, y, INK);
    if (hash2(i, 7, 97) < 0.5) r.put(x + 1, y, INK);
  }
  return { x: cx - 9, y: domeY - R - 2 };
}
