// The open sea's pictures, painted by the harbour's painters (../hub/harbour/art): its sky, its sea, its
// lighthouse seen from far away and one of its boats. The island and its coasts are not painted at all.
//
// All of it is one ink on nothing: where the paper is bare the page shows, grain and all, and the light of
// the lighthouse can turn any of it over by itself (frame.ts). So another theme is only another ink (tint).
// Every picture is painted in the ink it is asked for: it can be made again at any time, for another layout.
import { BOAT_FRAMES, paintBoat } from "../hub/harbour/art/boats";
import { LIGHTHOUSE_BOX, paintLighthouse } from "../hub/harbour/art/lighthouse";
import { CLEAR, INK, Raster } from "../hub/harbour/art/raster";
import { paintSeaTiles, SEA_TILE } from "../hub/harbour/art/sea";
import { paintMoon, paintNight, paintStars, type SkyFrame, type Twinkle } from "../hub/harbour/art/sky";
import { packed, paint } from "../hub/harbour/layers";
import { HORIZON } from "../hub/harbour/world";
import type { Keeps } from "./clearing";
import type { Place } from "./layout";

export function surface(width: number, height: number): HTMLCanvasElement {
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, width);
  canvas.height = Math.max(1, height);
  return canvas;
}
export const penOf = (canvas: HTMLCanvasElement) => canvas.getContext("2d")!;

/** Everything on a canvas in another ink. */
export function tint(canvas: HTMLCanvasElement, ink: string): void {
  const pen = penOf(canvas);
  pen.save();
  pen.setTransform(1, 0, 0, 1, 0, 0);
  pen.globalCompositeOperation = "source-in";
  pen.fillStyle = ink;
  pen.fillRect(0, 0, canvas.width, canvas.height);
  pen.restore();
}

/** What stands on the water, and the shape it hides the water with. */
export interface Figure {
  ink: HTMLCanvasElement;
  body: HTMLCanvasElement;
}

export interface Art {
  /** Down to the horizon. */
  sky: HTMLCanvasElement;
  twinkles: Twinkle[];
  tower: Figure;
  /** The lamp, from the tower's foot. */
  lamp: { x: number; y: number };
  boat: Figure[];
  sea: HTMLCanvasElement[][];
}

/** The painters' colours here: their ink is ours, the rest is nothing; or, for a shape, all they paint. */
const inkOnly = (ink: string) => {
  const colours = new Uint32Array(256);
  colours[INK] = packed(ink);
  return colours;
};
const solid = (ink: string) => new Uint32Array(256).fill(packed(ink), 1);

function* picture(pixels: Uint8Array, width: number, height: number, colours: Uint32Array): Generator<void, HTMLCanvasElement, void> {
  const canvas = surface(width, height);
  yield* paint(canvas, pixels, colours);
  return canvas;
}

/** The sky of a view, its horizon at the world's; `keeps`: what stays of it round the words. */
export function* paintSky(place: Place, keeps: Keeps, ink: string): Generator<void, Pick<Art, "sky" | "twinkles">, void> {
  const { cols, horizon, moon } = place, top = HORIZON - horizon;
  const sky: SkyFrame = { width: cols, top, river: (x) => top + horizon * (0.05 + (0.62 * x) / cols) };
  // (The words are not looked at here: whatever they are, the sky away from them is the same.)
  const clear = (x: number, y: number, radius: number) => !moon || Math.hypot(moon.x - x, moon.y + top - y) > moon.r + radius;
  const raster = new Raster(cols, horizon, 0, top);
  // (Only the glow's rows: there is no paper to lay over it.)
  yield* paintNight(raster, { ...sky, top: Math.max(top, HORIZON - 56) });
  const twinkles = yield* paintStars(raster, sky, clear);
  yield* thin(raster.colour, cols, keeps);
  if (moon) paintMoon(raster, { ...moon, y: moon.y + top });
  yield;
  return { sky: yield* picture(raster.colour, cols, horizon, inkOnly(ink)), twinkles: twinkles.filter(({ x, y, size }) => keeps(x, y - top, size)) };
}

/** The pixels of the largest star. (The haze at the horizon can hang together: it goes in bits.) */
const STAR = 5;

/** Takes off what does not stay, a star at a time: a bright one goes with its rays. The horizon itself, the last row, stays. */
function* thin(pixels: Uint8Array, cols: number, keeps: Keeps): Generator<void, void, void> {
  const seen = new Uint8Array(pixels.length), star: number[] = [];
  const end = pixels.length - cols;
  for (let i = 0; i < end; i++) {
    if (i % (cols * 48) === 0) yield;
    if (pixels[i] !== INK || seen[i]) continue;
    star.length = 0;
    star.push(i);
    seen[i] = 1;
    for (let k = 0; k < star.length; k++) {
      const at = star[k], x = at % cols;
      if (star.length >= STAR) continue;
      for (const next of [x > 0 ? at - 1 : -1, x < cols - 1 ? at + 1 : -1, at + cols]) {
        if (next < 0 || next >= end || seen[next] || pixels[next] !== INK) continue;
        seen[next] = 1;
        star.push(next);
      }
    }
    // (Its first pixel is its tip: the rest of it comes no closer than its rays are long.)
    if (!keeps(i % cols, (i / cols) | 0, star.length > 1 ? 1 : 0)) for (const at of star) pixels[at] = CLEAR;
  }
}

/** The lighthouse as it looks from out here: the harbour's own, `shrink` of its pixels to one. Its lamp's place is left open. */
export function* paintTower(shrink: number, colour: string): Generator<void, Pick<Art, "tower" | "lamp">, void> {
  const { x: left, y: top, width, height } = LIGHTHOUSE_BOX;
  const raster = new Raster(width, height, left, top), lamp = paintLighthouse(raster);
  yield;
  const cols = Math.ceil(width / shrink), rows = Math.ceil(height / shrink);
  const ink = new Uint8Array(cols * rows), body = new Uint8Array(cols * rows);
  let foot = 0;
  for (let y = 0; y < rows; y++) {
    let across = 0, bright = 0;
    for (let x = 0; x < cols; x++) {
      let solid = 0, inked = 0;
      for (let j = 0; j < shrink; j++) {
        for (let i = 0; i < shrink; i++) {
          const c = raster.get(left + x * shrink + i, top + y * shrink + j);
          if (c !== CLEAR) solid++;
          if (c === INK) inked++;
        }
      }
      if (solid * 2 < shrink * shrink) continue;
      foot = y;
      body[y * cols + x] = INK;
      across += solid;
      bright += inked;
    }
    // (So small, only its broad bands are left of it: a row is lit, or it is its two edges.)
    for (let x = 0; x < cols; x++) {
      const at = y * cols + x;
      if (body[at] && (bright * 2.3 >= across || !body[at - 1] || !body[at + 1])) ink[at] = INK;
    }
  }
  const at = { x: Math.floor((lamp.x - left) / shrink) - (cols >> 1), y: Math.floor((lamp.y - top) / shrink) - foot };
  return { tower: { ink: yield* picture(ink, cols, foot + 1, inkOnly(colour)), body: yield* picture(body, cols, foot + 1, inkOnly(colour)) }, lamp: at };
}

/** The frames of a sailing boat adrift, and the sea's tiles. */
export function* paintWater(ink: string): Generator<void, Pick<Art, "boat" | "sea">, void> {
  const boat: Figure[] = [];
  for (let frame = 0; frame < BOAT_FRAMES; frame++) {
    const { colour, width, height } = paintBoat({ id: "", x: 0, y: 0, heading: "a", size: "sail" }, frame);
    boat.push({ ink: yield* picture(colour, width, height, inkOnly(ink)), body: yield* picture(colour, width, height, solid(ink)) });
  }
  const sea: HTMLCanvasElement[][] = [];
  for (const frames of paintSeaTiles()) {
    yield;
    const look: HTMLCanvasElement[] = [];
    for (const tile of frames) look.push(yield* picture(tile, SEA_TILE.width, SEA_TILE.height, inkOnly(ink)));
    sea.push(look);
  }
  return { boat, sea };
}
