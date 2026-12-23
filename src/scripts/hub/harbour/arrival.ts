// The town composing itself, on every arrival at the home after the first load's intro (../../intro.ts) and
// in the same language: out of coarse blocks, then medium, then fine ones, down to the picture's own
// dots (../../intro/dots.ts). First the sky and the sea, from the horizon out, round an empty place; then
// the island in it, from its shore up. The lights are the scene's (scene.ts), which lights them last.
//
// The sea of the page that is not there (../../adrift/scene.ts) composes itself in the same way (seaOrder).
//
// The scene draws itself whole on its canvas, each frame; what has not arrived yet is then taken off it
// and the blocks put there. Where nothing is drawn the page's own paper shows.
import { hash2 } from "./art/noise";
import { Breaking, TILE } from "../../intro/dots";
import { ZONE, type WorldPicture } from "./art/paint-world";
import type { Camera } from "./iso";
import { parseColour, type Palette } from "./layers";
import { HORIZON, ISLAND_BOX } from "./world";

/** ms from the first frame seen: how long the wave takes to reach the last tile, how long a tile stays at each grain; when the lights come on; the end. */
export const ARRIVAL = { spread: 600, grain: 95, lights: [720, 1100], end: 1100 } as const;
/** The share of the spread the sky and the sea take, and when the island begins. */
const WATER = 0.55, ISLAND = 0.38;
/** How ragged the front is, in shares of the spread. */
const RAGGED = 0.16;

/** When a tile of the scene comes: 0 … 1 of the spread, from its middle (canvas px), its column and its row. */
export type ComingOrder = (x: number, y: number, col: number, row: number) => number;

/** Two sizes of fingers in a front, and each tile's own lateness: 0 … 1. */
const ragged = (col: number, row: number) => hash2(col >> 2, row >> 1, 21) * 0.55 + hash2(col, row, 22) * 0.45;

/** The town's: the sky and the sea from the horizon out, then the island from its shore up. `rows`: the view's. */
export function townOrder(camera: Camera, world: WorldPicture, rows: number): ComingOrder {
  const far = Math.max(HORIZON - camera.y, camera.y + rows - HORIZON), foot = ISLAND_BOX.y + ISLAND_BOX.height;
  return (x, y, col, row) => {
    const wx = Math.min(world.width - 1, camera.x + x), wy = Math.min(world.height - 1, camera.y + y);
    const land = world.zones[Math.floor(wy) * world.width + Math.floor(wx)] === ZONE.land;
    const way = land
      ? ISLAND + (1 - ISLAND - RAGGED) * Math.max(0, Math.min(1, (foot - wy) / ISLAND_BOX.height))
      : (WATER - RAGGED) * (Math.abs(wy - HORIZON) / far);
    return way + RAGGED * ragged(col, row);
  };
}

/** The open sea's: from its horizon out, `horizon` being its row in a view of `rows`. */
export function seaOrder(horizon: number, rows: number): ComingOrder {
  const far = Math.max(horizon, rows - horizon);
  return (_x, y, col, row) => (1 - RAGGED) * (Math.abs(y - horizon) / far) + RAGGED * ragged(col, row);
}

export class Composition {
  private readonly dots = document.createElement("canvas");
  private readonly mask = document.createElement("canvas");
  private readonly veil: ImageData;
  private readonly breaking: Breaking;
  private readonly rgb: { ink: readonly number[]; paper: readonly number[] };
  /** All of it has come. */
  over = false;

  /**
   * `picture`: the scene's canvas, as it is now whole and dark; `spread`: how long the wave takes to reach the last
   * tile (ms). `still`: nothing in the picture moves until all of it has come, and it stays as it is: the tiles
   * carry it, and there is nothing to be drawn under them and taken off.
   */
  constructor(picture: HTMLCanvasElement, palette: Pick<Palette, "ink" | "paper">, order: ComingOrder, spread: number = ARRIVAL.spread, private readonly still = false) {
    const { dots, mask } = this, { width, height } = picture;
    dots.width = width;
    dots.height = height;
    mask.width = Math.ceil(width / TILE);
    mask.height = Math.ceil(height / TILE);
    this.veil = new ImageData(mask.width, mask.height);
    const hidden = new Uint32Array(this.veil.data.buffer).fill(0xff000000);
    this.rgb = { ink: parseColour(palette.ink) ?? [255, 255, 255], paper: parseColour(palette.paper) ?? [0, 0, 0] };
    this.breaking = new Breaking(dots.getContext("2d")!, picture, { x: 0, y: 0, width, height }, { x: 0, y: 0 }, spread, ARRIVAL.grain, {
      clear: true,
      under: !still,
      order,
      gone: (col, row) => (hidden[row * mask.width + col] = 0),
    });
    // (The picture is read here: afterwards the canvas shows what has come of it.)
    this.prepare(0.1);
  }

  /** Makes the grains, `slice` ms at a call; true once they are there. */
  prepare(slice: number): boolean {
    return this.breaking.prepare(this.rgb.ink, this.rgb.paper, slice);
  }

  /** On the scene just drawn (on a bare canvas, if it is still): what has not come yet at `time` (ms) goes, and what is coming shows. */
  draw(context: CanvasRenderingContext2D, time: number): void {
    if (this.over) return;
    // (A tile's first grain is its first sign: no splinters here, nothing has been written.)
    this.over = this.breaking.draw(time + ARRIVAL.grain);
    if (this.still) return void context.drawImage(this.dots, 0, 0);
    if (this.over) return;
    const { mask, dots } = this;
    mask.getContext("2d")!.putImageData(this.veil, 0, 0);
    context.save();
    // (Should it fail half way, whoever draws next does not erase.)
    try {
      context.setTransform(1, 0, 0, 1, 0, 0);
      context.imageSmoothingEnabled = false;
      context.globalCompositeOperation = "destination-out";
      context.drawImage(mask, 0, 0, mask.width * TILE, mask.height * TILE);
      context.globalCompositeOperation = "source-over";
      context.drawImage(dots, 0, 0);
    } finally {
      context.restore();
    }
  }
}
