// The intro's second language, dots. Two waves over the cover, tile by tile, each a little ragged:
// - Breaking: the written characters crack into splinters thrown outwards, and fall into coarse blocks, then
//   medium, then fine ones, each a dither of the picture at that grain, down to the picture itself.
// - Dissolve: the bare cover thins out over whatever is under it, through the same grains.
// A tile only changes a handful of times. On a large screen that is still tens of thousands of touches a
// second, too many calls for a slow processor: Breaking makes them in a buffer of pixels, and hands the
// canvas only the chunks that changed.
import { bayer } from "../hub/harbour/dither";
import { hash2 } from "../hub/harbour/art/noise";

/** A tile's side: the coarsest block (canvas px). */
export const TILE = 8;
/** The grains, coarse to fine: the block's side in the picture's pixels. */
const GRAINS = [8, 4, 2] as const;
/** The buffer's chunks: a changed one goes to the canvas whole (px, a multiple of the tile). */
const CHUNK = 64;
/** Work on the grains done in a frame (ms). */
const SLICE = 5;
/** How far a splinter of a character is thrown (px). */
const THROW = 5;

export interface Area {
  x: number;
  y: number;
  width: number;
  height: number;
}

const surface = (width: number, height: number) => {
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, width);
  canvas.height = Math.max(1, height);
  return canvas;
};

/** A tile's time in a wave (0 … 1), from its middle (px of the area's canvas), its column and its row. */
type Order = (x: number, y: number, col: number, row: number) => number;

/** The tiles of an area in the order a wave from a point reaches them, with their times (0 … 1, a little more with the raggedness). */
class Wave {
  private readonly cols: number;
  private readonly tiles: Int32Array;
  private readonly times: Float32Array;

  constructor(readonly area: Area, from: { x: number; y: number }, ragged: number, private readonly side: number, flat = 1, order?: Order) {
    this.cols = Math.ceil(area.width / side);
    const rows = Math.ceil(area.height / side), n = this.cols * rows;
    const far = Math.max(
      ...[[0, 0], [1, 0], [0, 1], [1, 1]].map(([i, j]) => Math.hypot(area.x + i * area.width - from.x, (area.y + j * area.height - from.y) * flat)),
    );
    const at = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      const col = i % this.cols, row = (i / this.cols) | 0;
      if (order) {
        at[i] = Math.max(0, order(area.x + (col + 0.5) * side, area.y + (row + 0.5) * side, col, row));
        continue;
      }
      const d = Math.hypot(area.x + (col + 0.5) * side - from.x, (area.y + (row + 0.5) * side - from.y) * flat) / far;
      // Fingers of a few tiles, and each tile's own lateness.
      at[i] = d * (1 - ragged) + ragged * (hash2(col >> 2, row >> 1, 21) * 0.55 + hash2(col, row, 22) * 0.45);
    }
    // In order by counting, in steps finer than a frame: a real sort is ten times as long.
    const STEPS = 1024, first = new Int32Array(STEPS + 1), step = (i: number) => Math.min(STEPS - 1, Math.floor(at[i] * STEPS));
    for (let i = 0; i < n; i++) first[step(i) + 1]++;
    for (let k = 0; k < STEPS; k++) first[k + 1] += first[k];
    this.tiles = new Int32Array(n);
    for (let i = 0; i < n; i++) this.tiles[first[step(i)]++] = i;
    this.times = Float32Array.from(this.tiles, (i) => Math.floor(at[i] * STEPS) / STEPS);
  }

  get length(): number {
    return this.tiles.length;
  }

  /** Visits the tiles whose time lies past `next` and up to `time`; gives the new `next`. */
  run(next: number, time: number, visit: (x: number, y: number, col: number, row: number) => void): number {
    const { area, side, cols } = this;
    while (next < this.tiles.length && this.times[next] <= time) {
      const i = this.tiles[next++], col = i % cols, row = (i / cols) | 0;
      visit(area.x + col * side, area.y + row * side, col, row);
    }
    return next;
  }
}

interface BreakingOptions {
  /** The picture itself lies under the cover, which is cleared to show it (the default); otherwise it is copied on it. */
  under?: boolean;
  /** The area's bare paper, with the page's grain, which shows where the picture has no ink. */
  sheet?: HTMLCanvasElement;
  /** Nothing is written on the cover, and nothing is painted where the picture has no ink. */
  clear?: boolean;
  /** Another order than the wave from the point. */
  order?: Order;
  /** A tile is down to the picture. */
  gone?: (col: number, row: number) => void;
}

/** The characters breaking into the picture's own dots. */
export class Breaking {
  private readonly wave: Wave;
  private readonly done = [0, 0, 0, 0, 0];
  /** The cover's pixels over the area, and the characters as they stood when the wave began. */
  private image: ImageData | null = null;
  private pixels = new Uint32Array(0);
  private written = new Uint32Array(0);
  private readonly changed: Uint8Array;
  private readonly grains: { pixels: Uint32Array; width: number }[] = [];

  /**
   * `spread`: how long the wave takes over the area; `hold`: how long a tile stays at a grain (ms).
   */
  constructor(private readonly pen: CanvasRenderingContext2D, private readonly picture: HTMLCanvasElement, private readonly area: Area, private readonly from: { x: number; y: number }, private readonly spread: number, private readonly hold: number, private readonly options: BreakingOptions = {}) {
    this.wave = new Wave(area, from, 0.16, TILE, 1.5, options.order);
    this.changed = new Uint8Array(Math.ceil(area.width / CHUNK) * Math.ceil(area.height / CHUNK));
  }

  /** Works out the grains, a slice (ms) a call, a step at least; true once all are there. The picture is read in the first. */
  prepare(ink: readonly number[], paper: readonly number[], slice = SLICE): boolean {
    this.making ??= this.grind(ink, paper);
    const until = performance.now() + slice;
    // (A step in any case: the first reads the picture, which may not be there at the next call.)
    do this.made ||= this.making.next().done === true;
    while (!this.made && performance.now() < until);
    return this.made;
  }

  private making: Generator<void, void, void> | null = null;
  private made = false;

  private *grind(ink: readonly number[], paper: readonly number[]): Generator<void, void, void> {
    const span = ink[0] + ink[1] + ink[2] - paper[0] - paper[1] - paper[2], base = paper[0] + paper[1] + paper[2];
    const { sheet, clear } = this.options;
    if (sheet) this.ground = new Uint32Array(sheet.getContext("2d")!.getImageData(0, 0, sheet.width, sheet.height).data.buffer);
    const [dot, solid] = new Uint32Array(Uint8ClampedArray.from([...ink.slice(0, 3), 255, ...paper.slice(0, 3), 255]).buffer);
    const bare = clear ? 0 : solid;
    this.bare = bare;
    let smaller = this.picture;
    for (let k = GRAINS.length - 1; k >= 0; k--) {
      // Halved, and halved again: each pixel of the small picture is the mean of the block it stands for.
      const half = surface(Math.ceil(smaller.width / 2), Math.ceil(smaller.height / 2));
      const pen = half.getContext("2d", { willReadFrequently: true })!;
      // (The scene's canvas is empty where its paper is bare.)
      pen.fillStyle = `rgb(${paper.slice(0, 3).join()})`;
      pen.fillRect(0, 0, half.width, half.height);
      pen.drawImage(smaller, 0, 0, smaller.width / 2, smaller.height / 2);
      yield;
      const { data } = pen.getImageData(0, 0, half.width, half.height);
      const pixels = new Uint32Array(half.width * half.height), gain = (k === 0 ? 1.35 : 1.25) * 64;
      yield;
      for (let y = 0, i = 0; y < half.height; y++) {
        if (y % 16 === 15) yield;
        for (let x = 0; x < half.width; x++, i++) {
          const share = (data[i * 4] + data[i * 4 + 1] + data[i * 4 + 2] - base) / span;
          pixels[i] = share * gain > bayer(x, y) + 0.5 ? dot : bare;
        }
      }
      this.grains.unshift({ pixels, width: half.width });
      smaller = half;
      yield;
    }
  }

  get length(): number {
    return this.spread + this.hold * (GRAINS.length + 1);
  }

  /**
   * The wave at `time` ms from its start: true once every tile is down to the picture. `shared`: something
   * else (the last characters) still draws on the cover, which is then read again first.
   */
  draw(time: number, shared = false): boolean {
    const { pen, wave, done, area, from } = this;
    const last = GRAINS.length + 1, { width } = area;
    if (!this.image || shared) {
      this.image = this.options.clear ? new ImageData(width, area.height) : pen.getImageData(area.x, area.y, width, area.height);
      this.pixels = new Uint32Array(this.image.data.buffer);
      // The characters as they stand, to take the splinters from.
      if (!this.written.length && !this.options.clear) this.written = this.pixels.slice();
    }
    // Splinters first, the picture last: a late tile goes through every state it owes, in order.
    for (let k = 0; k <= last; k++) {
      const until = (time - this.hold * k) / this.spread;
      if (k === 0) {
        if (this.options.clear) continue;
        done[k] = wave.run(done[k], until, (x, y, col, row) => {
          const dx = x - from.x, dy = y - from.y, far = Math.hypot(dx, dy) || 1, power = THROW * (0.4 + hash2(col, row, 23));
          this.copy(this.written, width, col * TILE, row * TILE, 1, col * TILE + Math.round((dx / far) * power), row * TILE + Math.round((dy / far) * power));
        });
      } else if (k < last) {
        const block = GRAINS[k - 1], n = TILE / block, grain = this.grains[k - 1];
        done[k] = wave.run(done[k], until, (_x, _y, col, row) => this.copy(grain.pixels, grain.width, col * n, row * n, block, col * TILE, row * TILE));
      } else if (this.options.under !== false) {
        done[k] = wave.run(done[k], until, (_x, _y, col, row) => {
          this.copy(null, 0, 0, 0, 1, col * TILE, row * TILE);
          this.options.gone?.(col, row);
        });
      }
      else {
        const own = this.own();
        done[k] = wave.run(done[k], until, (_x, _y, col, row) => this.copy(own, this.picture.width, col * TILE, row * TILE, 1, col * TILE, row * TILE));
      }
    }
    this.flush();
    return done[last] === wave.length;
  }

  private ground: Uint32Array | null = null;
  private bare = 0;
  private ownPixels: Uint32Array | null = null;
  /** The picture's pixels, when it is copied on the cover. */
  private own(): Uint32Array {
    return (this.ownPixels ??= new Uint32Array(this.picture.getContext("2d")!.getImageData(0, 0, this.picture.width, this.picture.height).data.buffer));
  }

  /** A tile of the buffer at (x, y), from (sx, sy) of a source, each of its pixels a block `block` px wide; without a source, bare. */
  private copy(source: Uint32Array | null, across: number, sx: number, sy: number, block: number, x: number, y: number): void {
    const { pixels, ground, bare, area: { width, height } } = this;
    const x0 = Math.max(0, x), x1 = Math.min(width, x + TILE), y0 = Math.max(0, y), y1 = Math.min(height, y + TILE);
    if (x0 >= x1 || y0 >= y1) return;
    for (let j = y0; j < y1; j++) {
      const row = (sy + Math.floor((j - y) / block)) * across + sx;
      for (let i = x0; i < x1; i++) {
        const from = source ? source[row + Math.floor((i - x) / block)] : 0, at = j * width + i;
        pixels[at] = ground && from === bare ? ground[at] : from;
      }
    }
    const cols = Math.ceil(width / CHUNK);
    for (const j of [y0, y1 - 1]) for (const i of [x0, x1 - 1]) this.changed[Math.floor(j / CHUNK) * cols + Math.floor(i / CHUNK)] = 1;
  }

  /** The changed chunks to the canvas, each run of them in a row at once. */
  private flush(): void {
    const { changed, area, pen } = this, cols = Math.ceil(area.width / CHUNK);
    for (let i = 0; i < changed.length; i++) {
      if (!changed[i]) continue;
      const col = i % cols, row = (i / cols) | 0;
      let n = 1;
      while (col + n < cols && changed[i + n]) n++;
      pen.putImageData(this.image!, area.x, area.y, col * CHUNK, row * CHUNK, n * CHUNK, CHUNK);
      i += n - 1;
    }
    changed.fill(0);
  }
}

/** The dither the cover is cut with at each step of its dissolving: how much is gone, in blocks of how many px. */
const THINNING = [[0.22, 4], [0.5, 4], [0.72, 2], [0.88, 1]] as const;

/** Patterns that take a share of the cover away, for "destination-out" (one set a context). */
export function thinners(pen: CanvasRenderingContext2D, scale = 1): CanvasPattern[] {
  return THINNING.map(([share, block]) => {
    const side = block * scale, tile = surface(8 * side, 8 * side), ink = tile.getContext("2d")!;
    for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) if (bayer(x, y) < share * 64) ink.fillRect(x * side, y * side, side, side);
    return pen.createPattern(tile, "repeat")!;
  });
}

/** The cover thinning out over an area, from a point. */
export class Dissolve {
  private readonly wave: Wave;
  private readonly done = [0, 0, 0, 0, 0];

  constructor(private readonly pen: CanvasRenderingContext2D, private readonly patterns: CanvasPattern[], area: Area, from: { x: number; y: number }, private readonly spread: number, private readonly hold: number, private readonly side: number = TILE * 4, ragged = 0.2) {
    this.wave = new Wave(area, from, ragged, side);
  }

  draw(time: number): boolean {
    const { pen, wave, done, side } = this;
    pen.save();
    pen.globalCompositeOperation = "destination-out";
    for (let k = 0; k <= this.patterns.length; k++) {
      pen.fillStyle = this.patterns[k] ?? "#000";
      done[k] = wave.run(done[k], (time - this.hold * k) / this.spread, (x, y) => pen.fillRect(x, y, side, side));
    }
    pen.restore();
    return done[this.patterns.length] === wave.length;
  }
}
