// Makes the page's grain (src/styles/grain.css): one 1-bit tile of sparse, irregular specks, like a sheet
// printed with too little ink. Seeded: the same tile every time. Run it after changing a number here:
//   node scripts/make-grain.mjs
import { writeFileSync } from "node:fs";
import { deflateSync } from "node:zlib";

/** The tile's side (CSS px): a multiple of the 12px Bayer tile of the covers that carry the grain, and large enough not to show its repeat. */
const SIZE = 384;
const SEED = 20261221;
/** Specks a tile, the least distance between two (px), and how much the ink's coverage varies (0: even). */
const SPECKS = 2300;
const GAP = 3;
const PATCHY = 0.75;
/** The two papers (--background), and how far a speck stands from each: lighter on the charcoal, darker on the cream. */
const CHARCOAL = [0x17, 0x17, 0x17], LIFT = 25;
const CREAM = [0xf2, 0xef, 0xe7], DROP = 24;

// One translucent grey gives both: over a paper p it makes p + alpha * (grey - p).
const alpha = Math.round(((LIFT + DROP) / (CREAM[1] - CHARCOAL[1])) * 255);
const grey = CHARCOAL.map((p, i) => Math.round(p + (LIFT / (LIFT + DROP)) * (CREAM[i] - p)));

let state = SEED;
const random = () => {
  state = (state + 0x6d2b79f5) >>> 0;
  let t = state;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const wrap = (n) => ((n % SIZE) + SIZE) % SIZE;

/** Smooth noise that wraps round the tile, `cells` features across it. */
function noise(cells) {
  const grid = Array.from({ length: cells * cells }, random);
  const at = (i, j) => grid[(j % cells) * cells + (i % cells)];
  const smooth = (t) => t * t * (3 - 2 * t);
  return (x, y) => {
    const u = (x / SIZE) * cells, v = (y / SIZE) * cells, i = Math.floor(u), j = Math.floor(v), a = smooth(u - i), b = smooth(v - j);
    return (at(i, j) * (1 - a) + at(i + 1, j) * a) * (1 - b) + (at(i, j + 1) * (1 - a) + at(i + 1, j + 1) * a) * b;
  };
}
// Patches of a few dozen px only: a larger one would be recognised at the next repeat.
const coarse = noise(9), fine = noise(23);

/** Row-major, 1 where there is ink. */
const ink = new Uint8Array(SIZE * SIZE);
const inked = (x, y) => ink[wrap(y) * SIZE + wrap(x)] === 1;
const crowded = (x, y) => {
  for (let j = -GAP; j <= GAP; j++) for (let i = -GAP; i <= GAP; i++) if (inked(x + i, y + j)) return true;
  return false;
};
for (let placed = 0; placed < SPECKS; ) {
  const x = Math.floor(random() * SIZE), y = Math.floor(random() * SIZE);
  if (random() < PATCHY * (0.6 * coarse(x, y) + 0.4 * fine(x, y)) * 1.5 || crowded(x, y)) continue;
  placed++;
  ink[y * SIZE + x] = 1;
  // Most are one pixel; some two, a few a crumb of three.
  const roll = random(), [dx, dy] = random() < 0.5 ? [1, 0] : [0, 1];
  if (roll < 0.22) ink[wrap(y + dy) * SIZE + wrap(x + dx)] = 1;
  if (roll < 0.05) ink[wrap(y + 1) * SIZE + wrap(x + 1)] = 1;
}

// A 1-bit indexed PNG: clear, and the grey.
const crcOf = (bytes) => {
  let crc = 0xffffffff;
  for (const byte of bytes) {
    crc ^= byte;
    for (let k = 0; k < 8; k++) crc = crc & 1 ? (crc >>> 1) ^ 0xedb88320 : crc >>> 1;
  }
  return (crc ^ 0xffffffff) >>> 0;
};
const chunk = (type, body) => {
  const named = Buffer.concat([Buffer.from(type, "latin1"), body]), out = Buffer.alloc(body.length + 12);
  out.writeUInt32BE(body.length, 0);
  named.copy(out, 4);
  out.writeUInt32BE(crcOf(named), body.length + 8);
  return out;
};
const header = Buffer.alloc(13);
header.writeUInt32BE(SIZE, 0);
header.writeUInt32BE(SIZE, 4);
header.set([1, 3, 0, 0, 0], 8);
const stride = SIZE / 8, rows = Buffer.alloc((stride + 1) * SIZE);
for (let y = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++) if (ink[y * SIZE + x]) rows[y * (stride + 1) + 1 + (x >> 3)] |= 0x80 >> (x & 7);
const png = Buffer.concat([
  Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
  chunk("IHDR", header),
  chunk("PLTE", Buffer.from([0, 0, 0, ...grey])),
  chunk("tRNS", Buffer.from([0, alpha])),
  chunk("IDAT", deflateSync(rows, { level: 9 })),
  chunk("IEND", Buffer.alloc(0)),
]);

writeFileSync(
  new URL("../src/styles/grain.css", import.meta.url),
  `/*
  The page's grain: made by scripts/make-grain.mjs, not by hand. One 1-bit tile, ${SIZE}px, of one translucent
  grey: lighter specks on the charcoal, darker ones on the cream. global.css says who paints it.
*/
:root {
  --grain: url("data:image/png;base64,${png.toString("base64")}");
}
`,
);
console.log(`${png.length} bytes, ${((ink.reduce((sum, bit) => sum + bit, 0) / ink.length) * 100).toFixed(2)}% inked, rgb(${grey}) at ${(alpha / 255).toFixed(3)}`);
