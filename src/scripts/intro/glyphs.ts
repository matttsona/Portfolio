// The intro's characters: a small 1-bit font, drawn as strokes on the cell and rasterised on the scene's
// own pixel grid, so that a character is made of the same dots it breaks into. Drawn here, not with the
// page's font: every platform gets the same picture, lines meet from cell to cell, and nothing waits for
// a font to load.

/** A cell of the character grid (canvas px). */
export interface Cell {
  width: number;
  height: number;
  /** The strokes' thickness, 1 or 2 px: 2 where the picture's pixels are finer than the page's. */
  weight: 1 | 2;
}

/** Each character's strokes on a unit cell (x right, y down): polylines as x, y, x, y, … */
const STROKES: Record<string, number[][]> = {
  "/": [[0.92, 0.02, 0.08, 0.98]],
  "\\": [[0.08, 0.02, 0.92, 0.98]],
  "|": [[0.5, 0, 0.5, 1]],
  _: [[0, 0.94, 1, 0.94]],
  "-": [[0.12, 0.5, 0.88, 0.5]],
  "=": [[0.08, 0.36, 0.92, 0.36], [0.08, 0.66, 0.92, 0.66]],
  "'": [[0.5, 0.06, 0.5, 0.3]],
  '"': [[0.3, 0.06, 0.3, 0.28], [0.72, 0.06, 0.72, 0.28]],
  ".": [[0.42, 0.86, 0.6, 0.86], [0.42, 0.76, 0.6, 0.76]],
  ",": [[0.55, 0.76, 0.55, 0.86, 0.36, 0.99]],
  ":": [[0.42, 0.34, 0.6, 0.34], [0.42, 0.72, 0.6, 0.72]],
  "^": [[0.08, 0.48, 0.5, 0.1, 0.92, 0.48]],
  "~": [[0.04, 0.6, 0.26, 0.42, 0.72, 0.62, 0.96, 0.44]],
  "#": [[0.36, 0.14, 0.26, 0.88], [0.78, 0.14, 0.68, 0.88], [0.04, 0.38, 0.96, 0.38], [0.04, 0.66, 0.96, 0.66]],
  "*": [[0.5, 0.16, 0.5, 0.78], [0.1, 0.3, 0.9, 0.64], [0.9, 0.3, 0.1, 0.64]],
  "+": [[0.5, 0.2, 0.5, 0.78], [0.08, 0.5, 0.92, 0.5]],
  o: [[0.3, 0.36, 0.7, 0.36, 0.88, 0.5, 0.88, 0.72, 0.7, 0.86, 0.3, 0.86, 0.12, 0.72, 0.12, 0.5, 0.3, 0.36]],
  "(": [[0.78, 0.02, 0.36, 0.26, 0.24, 0.5, 0.36, 0.76, 0.78, 0.98]],
  ")": [[0.22, 0.02, 0.64, 0.26, 0.76, 0.5, 0.64, 0.76, 0.22, 0.98]],
  "[": [[0.8, 0.04, 0.26, 0.04, 0.26, 0.96, 0.8, 0.96]],
  "]": [[0.2, 0.04, 0.74, 0.04, 0.74, 0.96, 0.2, 0.96]],
  A: [[0.08, 0.92, 0.5, 0.1, 0.92, 0.92], [0.24, 0.64, 0.76, 0.64]],
  "%": [[0.9, 0.1, 0.1, 0.9], [0.16, 0.16, 0.34, 0.16, 0.34, 0.32, 0.16, 0.32, 0.16, 0.16], [0.68, 0.68, 0.86, 0.68, 0.86, 0.84, 0.68, 0.84, 0.68, 0.68]],
};

/** The block the pens draw with: a cursor, not a character of the font. */
export const BLOCK = "\u2588";
const CHARACTERS = [" ", BLOCK, ...Object.keys(STROKES)];
const CODES = new Map(CHARACTERS.map((character, i) => [character, i]));

/** A character's place in the atlas (0: a blank). */
export const codeOf = (character: string): number => CODES.get(character) ?? 0;

/** The font's pixels at a cell size: for each code, the pixels that are ink (x, y pairs). */
function rasterise({ width, height, weight }: Cell): [number, number][][] {
  return CHARACTERS.map((character) => {
    const pixels = new Map<string, [number, number]>();
    const put = (x: number, y: number) => {
      if (x >= 0 && y >= 0 && x < width && y < height) pixels.set(`${x},${y}`, [x, y]);
    };
    if (character === BLOCK) {
      for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) put(x, y);
    }
    for (const stroke of STROKES[character] ?? []) {
      for (let i = 0; i + 3 < stroke.length; i += 2) {
        const x0 = stroke[i] * (width - 1), y0 = stroke[i + 1] * (height - 1);
        const x1 = stroke[i + 2] * (width - 1), y1 = stroke[i + 3] * (height - 1);
        const steps = Math.max(1, Math.round(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0))));
        const upright = Math.abs(y1 - y0) > Math.abs(x1 - x0);
        for (let k = 0; k <= steps; k++) {
          const x = Math.round(x0 + ((x1 - x0) * k) / steps), y = Math.round(y0 + ((y1 - y0) * k) / steps);
          put(x, y);
          if (weight === 2) put(upright ? (x > 0 ? x - 1 : 1) : x, upright ? y : y > 0 ? y - 1 : 1);
        }
      }
    }
    return [...pixels.values()];
  });
}

/** Every character side by side on one canvas, ink on paper: a cell is one opaque copy. */
export function drawAtlas(cell: Cell, ink: string, paper: string): HTMLCanvasElement {
  const atlas = document.createElement("canvas");
  atlas.width = cell.width * CHARACTERS.length;
  atlas.height = cell.height;
  const pen = atlas.getContext("2d")!;
  pen.fillStyle = paper;
  pen.fillRect(0, 0, atlas.width, atlas.height);
  pen.fillStyle = ink;
  for (const [code, pixels] of rasterise(cell).entries()) for (const [x, y] of pixels) pen.fillRect(code * cell.width + x, y, 1, 1);
  return atlas;
}
