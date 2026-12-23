// The painted world (art/paint-world.ts) as canvases in the theme's colours: the sky, the land (in its
// own box), the lit panes, the lighthouse alone, the boats' frames and the sea's pattern tiles — and the
// land, the boats and the sea once more in negative (the theme's two tones swapped), which the
// lighthouse's cone shows, with the land and the sea also cut to the Bayer levels of the cone's dithered
// edge (only a level's pixels kept, anchored to the world). Built once per mount and recoloured only when
// the theme changes (the pictures are indexed, so a theme is a palette); never touched per frame.

import { PatternCache } from "./dither";
import type { Sprite, WorldPicture } from "./art/paint-world";
import { DARK, INK, LIGHT, PANE, PAPER, SHADED, WARM } from "./art/raster";
import { STRENGTHS, type HouseLight } from "./art/houselight";
import { SEA_TILE } from "./art/sea";
import { CONE_STEPS } from "./lights";
import { HORIZON } from "./world";

/** The colours the scene paints with, read from the page's tokens. */
export interface Palette {
  paper: string;
  ink: string;
  warm: string;
  accents: Record<string, string>;
}

interface BoatLayer {
  frames: HTMLCanvasElement[];
  front: HTMLCanvasElement;
}

export interface Layers {
  sky: HTMLCanvasElement;
  /** The land, a canvas for each of world.pieces. */
  land: HTMLCanvasElement[];
  /** The panes of the windows that are on, over the island (world.pieces[0]'s box). */
  panes: HTMLCanvasElement;
  /** The lighthouse's own pixels, in world.lighthouse's box. */
  lighthouse: HTMLCanvasElement;
  boats: BoatLayer[];
  /** sea[look][frame]. */
  sea: CanvasPattern[][];
  /**
   * The same in negative: what the lighthouse's cone shows (the land its lamp does not reach stays as it is). `edges[k]`: the land and the sea in negative
   * with only CONE_STEPS[k].keep of their pixels kept (the rest transparent), for the cone's dithered edge
   * and its far end.
   */
  negative: { land: HTMLCanvasElement[]; boats: BoatLayer[]; sea: CanvasPattern[][]; edges: EdgeCut[] };
  patterns: PatternCache;
  palette: Palette;
  /** The page is the light theme's: ink on light paper, where the coloured lights need more of their colour. */
  day: boolean;
  /** Where the island's box starts in the world (the panes are drawn there too). */
  origin: { x: number; y: number };
}

/** The negative cut to one of the cone's edge levels: the land and the sea (the boats turn negative whole). */
export interface EdgeCut {
  land: HTMLCanvasElement[];
  sea: CanvasPattern[][];
}

const canvas = (width: number, height: number) => {
  const c = document.createElement("canvas");
  c.width = Math.max(1, width);
  c.height = Math.max(1, height);
  return c;
};

/** How many colours had to be drawn and read back (the probe's; none with the site's tokens). */
export const colourReads = { count: 0 };

const NUMBER = String.raw`[+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?`;
const RGB = new RegExp(String.raw`^rgba?\(\s*(${NUMBER})[\s,]+(${NUMBER})[\s,]+(${NUMBER})\s*(?:[,/]\s*(${NUMBER})\s*)?\)$`, "i");
const SRGB = new RegExp(String.raw`^color\(\s*srgb\s+(${NUMBER})\s+(${NUMBER})\s+(${NUMBER})\s*(?:/\s*(${NUMBER})\s*)?\)$`, "i");

/**
 * An opaque computed colour as [r, g, b] (0–255), from the two forms a browser serialises one in:
 * `rgb()` and `color(srgb …)` (a color-mix() in srgb, in Chromium). Null for anything else, or with an
 * alpha under 1.
 */
export function parseColour(colour: string): [number, number, number] | null {
  const rgb = RGB.exec(colour.trim());
  const srgb = rgb ? null : SRGB.exec(colour.trim());
  const match = rgb ?? srgb;
  if (!match || (match[4] !== undefined && Number(match[4]) < 1)) return null;
  const scale = rgb ? 1 : 255;
  return [1, 2, 3].map((k) => Math.max(0, Math.min(255, Math.round(Number(match[k]) * scale)))) as [number, number, number];
}

/** Any CSS colour as packed RGBA (little-endian, as ImageData's Uint32 view reads it). */
export function packed(colour: string): number {
  // A computed colour is read as it is. Anything else is drawn and read back: a canvas read can stall a
  // fresh page for a long moment, so only when needed.
  const parsed = parseColour(colour);
  if (parsed) return ((255 << 24) | (parsed[2] << 16) | (parsed[1] << 8) | parsed[0]) >>> 0;
  colourReads.count++;
  const probe = canvas(1, 1).getContext("2d", { willReadFrequently: true })!;
  probe.fillStyle = "#000";
  probe.fillStyle = colour;
  probe.fillRect(0, 0, 1, 1);
  const [r, g, b] = probe.getImageData(0, 0, 1, 1).data;
  return ((255 << 24) | (b << 16) | (g << 8) | r) >>> 0;
}

/** Relative brightness of a packed colour (ABGR), enough to tell the theme's light colour from its dark. */
function luminance(colour: number): number {
  return 0.2126 * (colour & 255) + 0.7152 * ((colour >> 8) & 255) + 0.0722 * ((colour >> 16) & 255);
}

/**
 * The theme's colours, read on a probe inside the harbour (its own tokens included). `accents`: CSS
 * colours by id (a manifesto's "var(--manifest)", say), resolved the same way.
 */
export function readPalette(root: HTMLElement, accents: Record<string, string> = {}): Palette {
  const probe = document.createElement("i");
  probe.hidden = true;
  root.append(probe);
  const read = (value: string) => {
    probe.style.color = value;
    return getComputedStyle(probe).color;
  };
  const palette: Palette = {
    paper: read("var(--background)"),
    ink: read("var(--foreground)"),
    warm: read("var(--harbour-warm, var(--foreground))"),
    accents: Object.fromEntries(Object.entries(accents).map(([id, value]) => [id, read(value)])),
  };
  probe.remove();
  return palette;
}

/** Runs a generator of steps to its end at once. */
export function drain<T>(steps: Generator<void, T, void>): T {
  for (;;) {
    const step = steps.next();
    if (step.done) return step.value;
  }
}

/** Pixels per step of the colouring (a few ms on a slow phone). */
const STEP_PIXELS = 60_000;

/**
 * Indexed pixels into a canvas through a colour table (CLEAR stays transparent), a band of rows at a
 * time, each band put on the canvas before the pause. One band-sized buffer serves every band, so a
 * recolour leaves no full-size images behind for the garbage collector.
 */
export function* paint(target: HTMLCanvasElement, pixels: Uint8Array, table: Uint32Array): Generator<void, void, void> {
  const context = target.getContext("2d")!;
  yield;
  const width = target.width;
  const rows = Math.max(1, Math.min(target.height, Math.floor(STEP_PIXELS / width)));
  const image = context.createImageData(width, rows);
  const out = new Uint32Array(image.data.buffer);
  for (let y = 0; y < target.height; y += rows) {
    const h = Math.min(rows, target.height - y);
    const start = y * width;
    const n = Math.max(0, Math.min(pixels.length - start, h * width));
    for (let i = 0; i < n; i++) out[i] = table[pixels[start + i]];
    if (n < h * width) out.fill(0, n, h * width);
    context.putImageData(image, 0, y, 0, 0, width, h);
    yield;
  }
}

function sprite(target: HTMLCanvasElement, s: Sprite, table: Uint32Array): HTMLCanvasElement {
  drain(paint(target, s.pixels, table));
  return target;
}

/** The layers, built in short steps (a generator, see paintWorldSteps). */
export function* buildLayers(world: WorldPicture, palette: Palette, context: CanvasRenderingContext2D): Generator<void, Layers, void> {
  const pieces = () => world.pieces.map((p) => canvas(p.width, p.height));
  const [island] = world.pieces;
  const layers: Layers = {
    sky: canvas(world.width, HORIZON),
    land: pieces(),
    panes: canvas(island.width, island.height),
    lighthouse: canvas(world.lighthouse.width, world.lighthouse.height),
    boats: [],
    sea: [],
    negative: { land: pieces(), boats: [], sea: [], edges: [] },
    // (A context of its own: the layers outlive the scene they are made for, and would keep its canvas.)
    patterns: new PatternCache(canvas(1, 1).getContext("2d") ?? context, (w, h) => canvas(w, h)),
    palette,
    day: false,
    origin: { x: island.x, y: island.y },
  };
  yield* colourLayers(layers, world, palette, context);
  return layers;
}

/** (Re)paints every layer in `palette`; the panes' canvas is cleared (the scene lights them again). */
export function* colourLayers(layers: Layers, world: WorldPicture, palette: Palette, context: CanvasRenderingContext2D): Generator<void, void, void> {
  const paper = packed(palette.paper), ink = packed(palette.ink), warm = packed(palette.warm);
  const paperIsLight = luminance(paper) >= luminance(ink);
  const light = paperIsLight ? paper : ink, dark = paperIsLight ? ink : paper;
  const table = (p: number, i: number, l: number, d: number) => {
    const t = new Uint32Array(SHADED * 2);
    t[PAPER] = p;
    t[PANE] = p;
    t[INK] = i;
    t[WARM] = warm;
    t[LIGHT] = l;
    t[DARK] = d;
    return t;
  };
  // The scene's colours, and its negative: the two tones swapped (the warm light stays warm).
  const positive = table(paper, ink, light, dark);
  const negative = table(ink, paper, dark, light);
  // What the lamp does not reach looks the same in both.
  for (const t of [positive, negative]) for (let i = 1; i < SHADED; i++) t[SHADED + i] = positive[i];
  layers.palette = palette;
  layers.day = paperIsLight;
  // Where the sky and the sea are bare the canvas is empty: the page's own paper shows there, with its
  // grain, on the page's pixels whatever the view does. The land, the boats and the tower stay solid.
  const open = positive.slice();
  open[PAPER] = 0;
  yield* paint(layers.sky, world.sky, open);
  for (const [i, piece] of world.pieces.entries()) {
    yield* paint(layers.land[i], piece.pixels, positive);
    yield* paint(layers.negative.land[i], piece.pixels, negative);
  }
  sprite(layers.lighthouse, world.lighthouse, positive);
  layers.panes.getContext("2d")!.clearRect(0, 0, layers.panes.width, layers.panes.height);
  yield;
  // The boats, a boat at a time (into new lists: the frames drawn meanwhile keep the old ones whole).
  for (const [colours, negativeSet] of [[positive, false], [negative, true]] as const) {
    const set: BoatLayer[] = [];
    for (const boat of world.boats) {
      set.push({
        frames: boat.frames.map((f) => sprite(canvas(f.width, f.height), f, colours)),
        front: sprite(canvas(boat.front.width, boat.front.height), boat.front, colours),
      });
      yield;
    }
    if (negativeSet) layers.negative.boats = set;
    else layers.boats = set;
  }
  // The sea's tiles, a tile at a time.
  const tiles: HTMLCanvasElement[][][] = [];
  for (const colours of [open, negative]) {
    const set: HTMLCanvasElement[][] = [];
    for (const frames of world.seaTiles) {
      const look: HTMLCanvasElement[] = [];
      for (const tile of frames) {
        const c = canvas(SEA_TILE.width, SEA_TILE.height);
        drain(paint(c, tile, colours));
        look.push(c);
        yield;
      }
      set.push(look);
    }
    tiles.push(set);
  }
  const patterns = (set: HTMLCanvasElement[][]) => set.map((frames) => frames.map((c) => context.createPattern(c, "repeat")!));
  const negativeTiles = tiles[1];
  layers.sea = patterns(tiles[0]);
  layers.negative.sea = patterns(negativeTiles);
  yield;
  // The cone's edge: the negative cut to each level (the same pixels of the world in the land and the sea,
  // so the land still covers the sea at every kept pixel). A sea tile repeats from the world's origin and
  // is a whole number of Bayer tiles, so its mask needs no offset.
  const edges: Layers["negative"]["edges"] = [];
  for (const { keep } of CONE_STEPS) {
    if (keep === 1) continue; // the core shows the whole negative
    const mask = layers.patterns.get(keep, "#000");
    if (!mask) continue;
    // A recolour reuses the big canvases (fewer to collect); no frame is drawn from them meanwhile.
    const land = layers.negative.edges[edges.length]?.land ?? world.pieces.map((p) => canvas(p.width, p.height));
    for (const [i, piece] of world.pieces.entries()) yield* keepOnly(land[i], layers.negative.land[i], mask, piece.x, piece.y);
    const sea: CanvasPattern[][] = [];
    for (const frames of negativeTiles) {
      const look: CanvasPattern[] = [];
      for (const tile of frames) {
        const c = canvas(tile.width, tile.height);
        drain(keepOnly(c, tile, mask, 0, 0));
        look.push(context.createPattern(c, "repeat")!);
        yield;
      }
      sea.push(look);
    }
    edges.push({ land, sea });
  }
  layers.negative.edges = edges;
  layers.patterns.clear();
}

/**
 * Copies a layer into `target` with only a level's pixels kept, the mask anchored to the world (`x`, `y`:
 * where the layer's top-left sits in it); a band of rows at a time.
 */
function* keepOnly(target: HTMLCanvasElement, source: HTMLCanvasElement, mask: CanvasPattern, x: number, y: number): Generator<void, void, void> {
  const pen = target.getContext("2d")!;
  const rows = Math.max(1, Math.floor(STEP_PIXELS / source.width));
  for (let top = 0; top < source.height; top += rows) {
    const h = Math.min(rows, source.height - top);
    pen.clearRect(0, top, source.width, h);
    pen.drawImage(source, 0, top, source.width, h, 0, top, source.width, h);
    // "destination-in" clears all it covers outside the fill: clipped to the band, the rows done stay.
    pen.save();
    pen.beginPath();
    pen.rect(0, top, source.width, h);
    pen.clip();
    pen.globalCompositeOperation = "destination-in";
    pen.setTransform(1, 0, 0, 1, -x, -y);
    pen.fillStyle = mask;
    pen.fillRect(x, y + top, source.width, h);
    pen.restore();
    yield;
  }
}

/** A project's house with its light on (art/houselight.ts), as it is now: a small canvas laid over the land. */
export interface Glow {
  light: HouseLight;
  image: HTMLCanvasElement;
  data: ImageData;
  /** The strength it is painted at, in STRENGTHS of 1; −1: to be painted. */
  shown: number;
}

export function glowOf(light: HouseLight): Glow {
  const image = canvas(light.box.width, light.box.height);
  return { light, image, data: new ImageData(image.width, image.height), shown: -1 };
}

/** The house's light at a strength (0: off). Its own patch is painted again, and only when it changes. */
export function paintGlow(glow: Glow, palette: Palette, strength: number): void {
  const step = Math.round(strength * STRENGTHS);
  if (step === glow.shown) return;
  glow.shown = step;
  const { from, hung } = glow.light;
  const out = new Uint32Array(glow.data.data.buffer);
  const warm = packed(palette.warm), paper = packed(palette.paper), ink = packed(palette.ink);
  for (let i = 0; i < from.length; i++) out[i] = from[i] !== 0 && from[i] <= step ? warm : 0;
  if (step > 0) for (const i of hung) out[i] = luminance(paper) < luminance(ink) ? paper : ink;
  glow.image.getContext("2d")!.putImageData(glow.data, 0, 0);
}

/** Lights or darkens one window's panes (world pixels) on the panes' canvas. */
export function setPane(layers: Layers, pixels: number[], on: boolean): void {
  const pen = layers.panes.getContext("2d")!;
  pen.fillStyle = layers.palette.warm;
  const { x, y } = layers.origin;
  for (let k = 0; k < pixels.length; k += 2) {
    if (on) pen.fillRect(pixels[k] - x, pixels[k + 1] - y, 1, 1);
    else pen.clearRect(pixels[k] - x, pixels[k + 1] - y, 1, 1);
  }
}
