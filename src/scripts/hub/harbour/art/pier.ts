// The pier: a plank deck on posts, out from the quay wall over the basin along +a, with bollards along
// its edge; and on the quay a few crates and barrels and a rack of drying nets.

import { dithered } from "../dither";
import { LEVEL, PIER, QUAY, frontCorner } from "../world";
import { INK, PAPER, polygon, type Raster } from "./raster";
import { corners, leftWall, rightWall, topFace } from "./shapes";

const DECK = 3; // the deck's thickness

export function paintPier(r: Raster): void {
  const deck = corners({ x: PIER.x, y: PIER.y, z: PIER.z - DECK, a: PIER.a, b: PIER.b, h: DECK });
  r.depthAt = frontCorner(PIER).y + 0.2;
  // Posts down to the water under both long edges, every 12 units, each with a ring of foam.
  for (let k = 9; k <= PIER.a; k += 12) {
    for (const across of [0, PIER.b]) {
      const x = Math.round(PIER.x + k - across), y = Math.round(PIER.y + (k + across) / 2);
      for (let v = 0; v <= PIER.z; v++) {
        r.put(x, y - v, v === 0 ? PAPER : INK);
        r.put(x + 1, y - v, v === 0 ? PAPER : v % 2 ? INK : PAPER);
      }
      r.put(x - 1, y + 1, INK);
      r.put(x + 2, y + 1, INK);
    }
  }
  // The deck: planks across it (along +b), every 3 units, a nail head here and there; its edges.
  const top = polygon(topFace(deck));
  r.fill(top, (x, y) => (((2 * y - x) % 6) + 6) % 6 === 0 ? INK : (((2 * y + x) % 14) + 14) % 14 === 0 && (((2 * y - x) % 6) + 6) % 6 === 2 ? INK : dithered(x, y, 0.06) ? INK : PAPER);
  const left = polygon(leftWall(deck)), right = polygon(rightWall(deck));
  r.fill(left, () => INK);
  r.fill(right, (x, y) => (dithered(x, y, 0.5) ? INK : PAPER));
  r.outline(top, INK, "tlr");
  // Bollards along the lit edge, and a ring at the head.
  for (let k = 12; k < PIER.a; k += 18) {
    const x = Math.round(deck.leftTop.x + k), y = Math.round(deck.leftTop.y + k / 2);
    for (let v = 1; v <= 3; v++) r.put(x, y - v, INK);
    r.put(x + 1, y - 3, INK);
    r.put(x + 1, y - 2, PAPER);
    r.put(x + 1, y - 1, INK);
  }
}

/** Crates, barrels and a net rack on the quay (positions in the quay's own ground units). */
export function paintQuayClutter(r: Raster): void {
  const at = (a: number, b: number) => ({ x: QUAY.x + a - b, y: QUAY.y + (a + b) / 2 });
  const items: [number, number, "crate" | "barrel"][] = [
    [4, 20, "crate"],
    [4, 28, "crate"],
    [10, 24, "barrel"],
    [6, 104, "barrel"],
    [4, 132, "crate"],
    [10, 136, "barrel"],
  ];
  for (const [a, b, kind] of items) {
    const p = at(a, b);
    r.depthAt = p.y + 4;
    if (kind === "crate") {
      // Slatted: boards on the lit side, a brace across the dark one.
      const box = corners({ x: p.x, y: p.y, z: LEVEL.quay, a: 6, b: 6, h: 5 });
      const L = polygon(leftWall(box)), R = polygon(rightWall(box)), T = polygon(topFace(box));
      r.fill(R, (px, py) => ((px + py) % 4 === 0 ? INK : PAPER));
      r.fill(L, (px, py) => (py % 2 === 0 ? INK : dithered(px, py, 0.5) ? INK : PAPER));
      r.fill(T, (px, py) => ((2 * py - px) % 3 === 0 ? INK : PAPER));
      r.outline(L, INK);
      r.outline(R, INK);
      r.outline(T, INK);
    } else {
      // A barrel: a lit left side, two hoops, its lid.
      const x = Math.round(p.x), top = Math.round(p.y) - LEVEL.quay - 1;
      for (let v = 0; v < 6; v++) {
        for (let dx = -2; dx <= 2; dx++) {
          const edge = dx === -2 || dx === 2 || v === 0 || v === 5;
          const hoop = v === 1 || v === 4;
          r.put(x + dx, top - v, edge || hoop ? INK : dx < 0 ? (dithered(x + dx, top - v, 0.5) ? INK : PAPER) : PAPER);
        }
      }
      for (let dx = -1; dx <= 1; dx++) r.put(x + dx, top - 6, PAPER);
    }
  }
  // The net rack: two poles along the quay and a sagging net between them, knotted in a mesh.
  const p = at(8, 54), q = at(8, 76);
  const nx = Math.round(q.x), ny = Math.round(q.y) - LEVEL.quay;
  const mx = Math.round(p.x), my = Math.round(p.y) - LEVEL.quay;
  r.depthAt = q.y + 1;
  for (let v = 0; v < 14; v++) {
    r.put(nx, ny - v, INK);
    r.put(mx, my - v, INK);
  }
  for (let x = nx; x <= mx; x++) {
    const t = (x - nx) / Math.max(1, mx - nx);
    const yTop = Math.round(ny - 12 + (my - ny) * t);
    const sag = Math.round(Math.sin(t * Math.PI) * 3);
    r.put(x, yTop, INK);
    for (let v = 1; v < 7 + sag; v++) if ((x + v) % 3 === 0 || (x - v) % 3 === 0) r.put(x, yTop + v, INK);
  }
}
