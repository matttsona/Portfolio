// The story's symbol as two text grids (pure: the build and the client draw with it alike). Every cell
// holds the manifesto's next character; the image shows it only where the symbol's luminance beats the
// 4×4 Bayer threshold of that cell (1-bit dithering: the letter is there or it is not), and only once
// the reveal has reached the cell. Inside the lens the image is blank and the lens grid shows every
// character, so the text reads in full there.
import type { Frame, Shape } from "./shapes";

/** The ordered-dither matrix: a cell is "on" when lum > (BAYER4[row % 4][col % 4] + 0.5) / 16. */
export const BAYER4: readonly (readonly number[])[] = [
  [0, 8, 2, 10],
  [12, 4, 14, 6],
  [3, 11, 1, 9],
  [15, 7, 13, 5],
];

export interface Lens {
  col: number;
  row: number;
  /** In cells across; rows count cellAspect times (a circle on screen). */
  radius: number;
}

export interface SymbolInput {
  cols: number;
  rows: number;
  /** A cell's height over its width. */
  cellAspect: number;
  shape: Shape;
  /** Seconds. */
  t: number;
  text: string;
  /** 0..1: the share of cells shown so far (default 1). */
  reveal?: number;
  seed?: number;
  lens?: Lens | null;
  /** Cells (row by row) whose letter has left the picture (manifest/passage.ts). */
  gone?: (cell: number) => boolean;
}

/** 0..1, stable per cell and seed: the order in which the reveal shows the cells. */
export function cellHash(col: number, row: number, seed = 0): number {
  let h = Math.imul(col + 1, 0x27d4eb2d) ^ Math.imul(row + 1, 0x165667b1) ^ Math.imul(seed + 1, 0x9e3779b9);
  h = Math.imul(h ^ (h >>> 15), 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

/**
 * The symbol is drawn in the whole grid, in units of its shorter side (a cell's height counts
 * `cellAspect` times its width, so nothing stretches); the shape lays itself out in that frame. Returns
 * two same-size grids, rows joined by "\n": the image and the lens.
 */
export function renderSymbol(o: SymbolInput): { image: string; lens: string } {
  const { cols, rows, cellAspect, shape, t, text } = o;
  const reveal = o.reveal ?? 1;
  const seed = o.seed ?? 0;
  const lens = o.lens ?? null;
  const side = Math.min(cols, rows * cellAspect) || 1;
  const frame: Frame = { w: cols / side, h: (rows * cellAspect) / side, cw: 1 / side, ch: cellAspect / side };
  const r2 = lens ? lens.radius * lens.radius : 0;
  const length = text.length;
  const image: string[] = [];
  const glass: string[] = [];
  let k = 0;
  for (let row = 0; row < rows; row++) {
    const y = ((row + 0.5) * cellAspect) / side;
    const bayer = BAYER4[row % 4];
    const dy = lens ? (row - lens.row) * cellAspect : 0;
    let a = "";
    let b = "";
    for (let col = 0; col < cols; col++, k++) {
      const char = length ? text[k % length] : " ";
      if (lens) {
        const dx = col - lens.col;
        if (dx * dx + dy * dy < r2) {
          a += " ";
          b += char;
          continue;
        }
      }
      b += " ";
      const on = !o.gone?.(k) && reveal > 0 && (reveal >= 1 || cellHash(col, row, seed) < reveal) && shape((col + 0.5) / side, y, t, frame) > (bayer[col % 4] + 0.5) / 16;
      a += on ? char : " ";
    }
    image.push(a);
    glass.push(b);
  }
  return { image: image.join("\n"), lens: glass.join("\n") };
}
