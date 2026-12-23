// One frame of the harbour, composed from the cached layers (layers.ts) on the scene's canvas, in world
// pixels shifted by the camera: the sky and its twinkling stars; the sea in bands that recede to the
// horizon, with the moon's path on it; the land, the lit panes, the projects' houses in their light and the boats; the lighthouse's cone, in
// which the scene shows in negative (its sides dithered, its far end thinning out in the same grain); the
// lighthouse itself over its cone and its lamp's flash; the observatory's thin beam and the pool of light
// where it points; the named stars, the manifestos' always haloed in their colour; and, while a star or a house
// opens, the dither wipe. The canvas is empty where the paper is bare (layers.ts): the page shows there, grain and
// all, so bare paper is never painted but uncovered (bare), as behind the wipe. Only
// pattern fills inside clip paths and whole-image copies: no per-pixel work, no image or canvas made per
// frame (a few small objects are).

import type { WorldPicture } from "./art/paint-world";
import { SEA_BANDS, SEA_BRIGHT, SEA_FRAMES } from "./art/sea";
import type { Box, Camera, Point } from "./iso";
import type { Glow, Layers } from "./layers";
import { CONE_POINTS, CONE_STEPS, coneOutline, exitOf, inPool, type Beam, type SpotBeam } from "./lights";
import { HORIZON, MOON, OBSERVATORY_POOL, type StarSlot } from "./world";

export interface StarView {
  slot: StarSlot;
  /** The manifesto's colour when it has one (a named star with no manifesto is a plain star). */
  accent: string | null;
  /** 0 dark … 1 fully lit. */
  lit: number;
  /** 0 … 1: the flare as it is chosen. */
  flare: number;
  /** Focused: drawn whole at once, even while the lights are still coming on. */
  now: boolean;
}

/** How far the scene's lights have come on, 0 … 1: the lamp and its cone, the observatory's beam, the halos. */
export interface Arrival {
  lights: number;
}

export interface Wipe {
  centre: Point;
  radius: number;
  accent: string;
}

export interface FrameState {
  camera: Camera;
  /** Ambient seconds: drives the twinkles, the waves, the boats and the stars' halos (still when it stops). */
  time: number;
  seaFrame: number;
  observatory: SpotBeam;
  /** The lighthouse's beam on the sea, in ground units around the tower's foot. */
  lighthouse: Beam;
  lampFlash: number;
  stars: StarView[];
  /** The projects' houses with their light on, painted for this frame (layers.ts paintGlow). */
  glows: readonly Glow[];
  boatFrames: number[];
  wipe: Wipe | null;
  arrival: Arrival;
}

export interface View {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** One step's outline of the cone, and the next one's inside it (world px), refilled for every ring. */
let outer = new Float64Array(CONE_POINTS * 2);
let inner = new Float64Array(CONE_POINTS * 2);
/** Where the cone may show: the view below the horizon. */
const water: Box = { x: 0, y: 0, width: 0, height: 0 };

function trace(context: CanvasRenderingContext2D, points: Float64Array): void {
  context.moveTo(points[0], points[1]);
  for (let i = 2; i < points.length; i += 2) context.lineTo(points[i], points[i + 1]);
  context.closePath();
}

export function drawFrame(context: CanvasRenderingContext2D, layers: Layers, world: WorldPicture, state: FrameState): void {
  const { camera: cam, arrival } = state;
  const view: View = { x: cam.x, y: cam.y, w: cam.cols, h: cam.rows };
  const ink = layers.palette.ink;
  const frame = state.seaFrame % SEA_FRAMES;
  context.setTransform(1, 0, 0, 1, -cam.x, -cam.y);
  context.imageSmoothingEnabled = false;
  context.clearRect(view.x, view.y, view.w, view.h);

  // The sky.
  if (view.y < HORIZON) {
    const h = Math.min(HORIZON, view.y + view.h) - view.y;
    context.drawImage(layers.sky, view.x, view.y, view.w, h, view.x, view.y, view.w, h);
    context.fillStyle = ink;
    for (const s of world.twinkles) {
      if (s.x < view.x || s.x >= view.x + view.w || s.y < view.y || s.y >= view.y + h) continue;
      const v = Math.sin(state.time * (1.3 + (s.phase % 1.7)) + s.phase * 7);
      const lit = arrival.lights === 1 && inPool(state.observatory, s);
      if (v < -0.2 && !lit) continue;
      context.fillRect(s.x, s.y, 1, 1);
      if (lit || (s.size === 2 && v > 0.6)) {
        context.fillRect(s.x - 1, s.y, 3, 1);
        context.fillRect(s.x, s.y - 1, 1, 3);
      }
    }
  }

  // The sea, the land on it, the panes and the boats.
  if (view.y + view.h > HORIZON) drawSea(context, layers.sea, view, frame, state.time, true);
  blitLand(context, layers.land, world, view);
  blit(context, layers.panes, world.pieces[0], view);
  drawGlows(context, state.glows, view);
  drawBoats(context, layers.boats, world, state, view);

  // The lighthouse's cone, in negative; the tower itself as it is over it; the lamp's flash.
  if (view.y + view.h > HORIZON && arrival.lights > 0) drawCone(context, layers, world, state, view, frame);
  if (layers.day && arrival.lights > 0) drawLampGlow(context, layers, world.lighthouseLamp, arrival.lights);
  blit(context, layers.lighthouse, world.lighthouse, view);
  // (It flashes as it comes on, too.)
  const flash = Math.max(arrival.lights === 1 ? state.lampFlash : 0, Math.sin(arrival.lights * Math.PI));
  if (flash > 0.05) {
    const lamp = world.lighthouseLamp;
    const arm = Math.round(3 + flash * 10);
    context.fillStyle = layers.palette.warm;
    context.fillRect(Math.round(lamp.x) - arm, Math.round(lamp.y), arm * 2 + 1, 1);
    context.fillRect(Math.round(lamp.x), Math.round(lamp.y) - Math.round(arm / 2), 1, arm + 1);
    const glow = layers.patterns.get(flash * 0.4, layers.palette.warm);
    if (glow) {
      context.fillStyle = glow;
      context.beginPath();
      context.ellipse(lamp.x, lamp.y, 6 + arm, 4 + arm / 2, 0, 0, Math.PI * 2);
      context.fill();
    }
  }

  if (arrival.lights > 0) drawSpot(context, layers, state.observatory, arrival.lights, view);
  if (view.y < HORIZON) {
    for (const star of state.stars) {
      drawStar(context, layers, star, state.time, star.now ? 1 : arrival.lights, arrival.lights === 1 && inPool(state.observatory, star.slot));
    }
  }

  if (state.wipe) drawWipe(context, layers, state.wipe);
  context.setTransform(1, 0, 0, 1, 0, 0);
}

/** A layer placed at a sprite's box, copied only where it meets the view. */
function blit(context: CanvasRenderingContext2D, image: HTMLCanvasElement, at: Box, view: View): void {
  const x0 = Math.max(view.x, at.x), y0 = Math.max(view.y, at.y);
  const x1 = Math.min(view.x + view.w, at.x + at.width), y1 = Math.min(view.y + view.h, at.y + at.height);
  if (x1 <= x0 || y1 <= y0) return;
  context.drawImage(image, x0 - at.x, y0 - at.y, x1 - x0, y1 - y0, x0, y0, x1 - x0, y1 - y0);
}

/** The projects' houses, lit: over the land and the panes, under the boats. */
function drawGlows(context: CanvasRenderingContext2D, glows: readonly Glow[], view: View): void {
  for (const glow of glows) if (glow.shown > 0) blit(context, glow.image, glow.light.box, view);
}

function blitLand(context: CanvasRenderingContext2D, land: HTMLCanvasElement[], world: WorldPicture, view: View): void {
  for (let i = 0; i < land.length; i++) blit(context, land[i], world.pieces[i], view);
}

/** The sea in its bands from the horizon down, and the moon's path: a wavering column widening forward. */
function drawSea(context: CanvasRenderingContext2D, sea: CanvasPattern[][], view: View, frame: number, time: number, open: boolean): void {
  drawWaves(context, sea, view, frame);
  if (MOON.x >= view.x - 80 && MOON.x <= view.x + view.w + 80) drawMoonPath(context, sea, MOON.x, view.y + view.h, frame, time, open);
}

/** The sea's bands. */
export function drawWaves(context: CanvasRenderingContext2D, sea: CanvasPattern[][], view: View, frame: number): void {
  let top = Math.max(view.y, HORIZON);
  const bottom = view.y + view.h;
  for (const band of SEA_BANDS) {
    const end = Math.min(band.until, bottom);
    if (end > top) {
      context.fillStyle = sea[band.look][frame];
      context.fillRect(view.x, top, view.w, end - top);
      top = end;
    }
  }
}

/** The path of a moon at `x`, from the horizon to `bottom`. */
export function drawMoonPath(context: CanvasRenderingContext2D, sea: CanvasPattern[][], x: number, bottom: number, frame: number, time: number, open: boolean): void {
  const wobble = (y: number) => Math.round(Math.sin(y * 0.14 + time * 1.7) * 2 + Math.sin(y * 0.05 - time) * 2);
  context.beginPath();
  context.moveTo(x - 2, HORIZON);
  for (let y = HORIZON; y <= bottom + 6; y += 6) context.lineTo(x - 3 - (y - HORIZON) * 0.05 + wobble(y), y);
  for (let y = Math.ceil((bottom + 6) / 6) * 6; y >= HORIZON; y -= 6) context.lineTo(x + 3 + (y - HORIZON) * 0.05 + wobble(y + 13), y);
  context.closePath();
  // (Its tiles are open between their strokes, which are not to lie over the sea's. In negative they are solid.)
  if (open) bare(context);
  context.fillStyle = sea[SEA_BRIGHT][(frame + 3) % SEA_FRAMES];
  context.fill();
}

function drawBoats(context: CanvasRenderingContext2D, boats: Layers["boats"], world: WorldPicture, state: FrameState, view: View): void {
  world.boats.forEach((boat, i) => {
    const f = state.boatFrames[i] % boat.frames.length;
    const frame = boat.frames[f];
    if (frame.x > view.x + view.w || frame.x + frame.width < view.x || frame.y > view.y + view.h || frame.y + frame.height < view.y) return;
    context.drawImage(boats[i].frames[f], frame.x, frame.y);
    context.drawImage(boats[i].front, boat.front.x, boat.front.y);
  });
}

/** Back to bare paper: the current path (or, with a pattern, that much of it) is taken off the canvas. */
export function bare(context: CanvasRenderingContext2D, pattern: CanvasPattern | string = "#000"): void {
  context.globalCompositeOperation = "destination-out";
  context.fillStyle = pattern;
  context.fill();
  context.globalCompositeOperation = "source-over";
}

/**
 * The lighthouse's cone: the scene below the horizon (sea, land, panes, boats) drawn again in negative
 * over the frame, clipped to the cone. Its sides and its far end are dithered in rings (CONE_STEPS): in
 * each, the land and the sea come from layers cut beforehand to that ring's Bayer level, so the frame only
 * fills and copies, clipped; nothing is composed offscreen or read back. The outlines are computed afresh
 * each frame into two kept arrays (the lighthouse turns on every frame, so a cache of paths never served).
 */
function drawCone(context: CanvasRenderingContext2D, layers: Layers, world: WorldPicture, state: FrameState, view: View, frame: number): void {
  water.x = view.x;
  water.y = Math.max(view.y, HORIZON);
  water.width = view.w;
  water.height = view.y + view.h - water.y;
  const { lighthouse: beam, arrival } = state;
  const { negative } = layers;
  coneOutline(outer, beam, 0, arrival.lights);
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (let i = 0; i < outer.length; i += 2) {
    x0 = Math.min(x0, outer[i]);
    x1 = Math.max(x1, outer[i]);
    y0 = Math.min(y0, outer[i + 1]);
    y1 = Math.max(y1, outer[i + 1]);
  }
  box.x = Math.max(water.x, Math.floor(x0));
  box.y = Math.max(water.y, Math.floor(y0));
  box.w = Math.min(water.x + water.width, Math.ceil(x1) + 1) - box.x;
  box.h = Math.min(water.y + water.height, Math.ceil(y1) + 1) - box.y;
  if (box.w <= 0 || box.h <= 0) return;

  const last = CONE_STEPS.length - 1;
  for (let k = 0; k <= last; k++) {
    const cut = k === last ? negative : negative.edges[k];
    // The sea, then the land: the cut ones share the ring's Bayer pixels, so the land still covers the sea.
    context.save();
    context.beginPath();
    trace(context, outer);
    if (k < last) {
      coneOutline(inner, beam, k + 1, arrival.lights);
      trace(context, inner);
    }
    context.clip("evenodd");
    drawSea(context, cut.sea, box, frame, state.time, false);
    blitLand(context, cut.land, world, box);
    context.restore();
    const spare = outer;
    outer = inner;
    inner = spare;
  }
  // The lit panes and houses keep their warm light; the boats turn negative whole, where half the scene does. (Boats
  // cut to the rings too cost several times the frame in Chromium: about 2.5 ms against 0.3 at 1280×800.)
  clipTo(context, beam, 0, arrival.lights);
  blit(context, layers.panes, world.pieces[0], box);
  drawGlows(context, state.glows, box);
  context.restore();
  clipTo(context, beam, HALF, arrival.lights);
  drawBoats(context, negative.boats, world, state, box);
  context.restore();
}
/** The cone's bounding box in the view, refilled each frame. */
const box: View = { x: 0, y: 0, w: 0, h: 0 };
/** The step from which at least half of the cone is negative. */
const HALF = CONE_STEPS.findIndex((s) => s.keep >= 0.5);

/** Saves the context and clips it to a step of the cone. */
function clipTo(context: CanvasRenderingContext2D, beam: Beam, step: number, power: number): void {
  coneOutline(outer, beam, step, power);
  context.save();
  context.beginPath();
  trace(context, outer);
  context.clip();
}

/** By day (ink on light paper) the lamp's own light shows round the lantern: warm dots thinning outwards. */
const LAMP_GLOW = [[27, 3 / 16], [19, 5 / 16], [12, 9 / 16]] as const;
function drawLampGlow(context: CanvasRenderingContext2D, layers: Layers, lamp: Point, power: number): void {
  for (const [radius, level] of LAMP_GLOW) disc(context, layers, lamp.x, lamp.y, radius * power, level, layers.palette.warm);
}

function disc(context: CanvasRenderingContext2D, layers: Layers, x: number, y: number, radius: number, level: number, colour: string): void {
  const pattern = layers.patterns.get(level, colour);
  if (!pattern || radius <= 0) return;
  context.fillStyle = pattern;
  context.beginPath();
  context.arc(x, y, radius, 0, Math.PI * 2);
  context.fill();
}

/** The pool of light in the sky: discs from its rim in, each a share of its radius, and their levels. */
export const POOL = [[1, 1 / 16], [0.86, 2 / 16], [0.7, 4 / 16], [0.53, 6 / 16], [0.36, 9 / 16], [0.2, 12 / 16]] as const;
/**
 * The beam to it, in strips: half-widths at the dome (world px) and at the pool (shares of its radius), its
 * level, how much of the way it goes, and how much of the way to the stage's edge when the pool is past it.
 * The two short ones are dense, so the light visibly starts at the dome, over the sea's own strokes.
 */
const RAY = [[2.5, 0.42, 1 / 16, 1, 0.92], [2, 0.2, 2 / 16, 1, 0.7], [3, 0.12, 4 / 16, 0.62, 0.5], [2.5, 0.08, 7 / 16, 0.36, 0.3]] as const;

/**
 * The observatory's light: a faint narrow beam from the dome to its target, and the pool there, the
 * brightest part; nothing past it. The pool shrinks where the stage's sides or top would cut it; with the
 * target out of view (panned away) the beam thins out before the stage's edge and there is no pool.
 */
function drawSpot(context: CanvasRenderingContext2D, layers: Layers, spot: SpotBeam, power: number, view: View): void {
  const { origin, target } = spot;
  const ink = layers.palette.ink;
  const dx = target.x - origin.x, dy = target.y - origin.y;
  const room = Math.min(target.x - view.x, view.x + view.w - target.x, target.y - view.y, view.y + view.h - target.y);
  stage.x = view.x;
  stage.y = view.y;
  stage.width = view.w;
  stage.height = view.h;
  // Coming on, the beam reaches out first, then the pool opens.
  const out = Math.min(1, power * 2);
  const reach = room > 0 ? 1 : Math.min(1, exitOf(stage, origin.x, origin.y, dx, dy));
  const radius = room > 0 ? Math.min(spot.radius, room) * Math.max(0, power * 2 - 1) : 0;
  const length = Math.hypot(dx, dy);
  for (const [from, to, level, way, last] of RAY) {
    const pattern = layers.patterns.get(level, ink);
    const share = out * (room > 0 ? way : reach * last);
    if (!pattern || length < 1) continue;
    const nx = -dy / length, ny = dx / length;
    const wide = from + (to * spot.radius - from) * share;
    const x = origin.x + dx * share, y = origin.y + dy * share;
    context.fillStyle = pattern;
    context.beginPath();
    context.moveTo(origin.x + nx * from, origin.y + ny * from);
    context.lineTo(x + nx * wide, y + ny * wide);
    context.lineTo(x - nx * wide, y - ny * wide);
    context.lineTo(origin.x - nx * from, origin.y - ny * from);
    context.closePath();
    context.fill();
  }
  for (const [share, level] of POOL) disc(context, layers, target.x + 0.5, target.y + 0.5, radius * share, level, ink);
}
const stage: Box = { x: 0, y: 0, width: 0, height: 0 };

/** Pixel offsets on a ring of radius r, every other one (a dotted circle), cached. */
const rings = new Map<number, [number, number][]>();
function ring(r: number): [number, number][] {
  let points = rings.get(r);
  if (!points) {
    const seen = new Set<string>();
    points = [];
    const steps = Math.max(16, Math.round(r * 7));
    for (let i = 0; i < steps; i++) {
      const a = (i / steps) * Math.PI * 2;
      const x = Math.round(Math.cos(a) * r), y = Math.round(Math.sin(a) * r);
      const key = `${x},${y}`;
      if (seen.has(key)) continue;
      seen.add(key);
      points.push([x, y]);
    }
    points = points.filter((_, i) => i % 2 === 0);
    rings.set(r, points);
  }
  return points;
}

/** How a manifesto's star breathes, 0–1: its halo's pulse (still while the ambient time stands still). */
export function starBreath(star: StarSlot, time: number): number {
  return (Math.sin(time * 1.3 + star.x * 0.37) + 1) / 2;
}

/** The radius of a manifesto's halo, unlit, at a breath (world px). */
export const HALO = { radius: 11, outer: 17 } as const;

/** The four dots round a waiting star. */
const CORNERS = [[-3, -3], [3, -3], [-3, 3], [3, 3]] as const;

/** By day the halo needs more of its colour to read as one on light paper: how much denser, and wider. */
const DAY = { outer: 0.16, inner: 0.24, wider: 2 } as const;

/** `glow`: how far its halo has come on (0 … 1); `pooled`: the observatory's pool is on it. */
function drawStar(context: CanvasRenderingContext2D, layers: Layers, star: StarView, time: number, glow: number, pooled: boolean): void {
  const { x, y, size } = star.slot;
  const { day } = layers;
  const ink = layers.palette.ink;
  if (!star.accent) {
    // A free named star: a steady bright cross, longer in the pool.
    const arm = Math.round(size * 1.5) + (pooled ? 2 : 0);
    context.fillStyle = ink;
    context.fillRect(x - arm, y, arm * 2 + 1, 1);
    context.fillRect(x, y - arm, 1, arm * 2 + 1);
    return;
  }
  const lit = Math.max(star.lit, star.flare);
  const breath = starBreath(star.slot, time);
  // Lit, the light on it takes its colour: the pool's own discs, over the pool's ink dots.
  if (lit > 0.02) for (const [share, level] of POOL) disc(context, layers, x + 0.5, y + 0.5, OBSERVATORY_POOL * share * lit, level, star.accent);
  // Always: a soft halo in the manifesto's colour, two dithers deep, breathing gently (the owner's
  // revision: "le stelle si illuminano e colorano un po' come il faro"). Lit, it grows and thickens.
  if (glow > 0) {
    const wider = day ? DAY.wider : 0;
    disc(context, layers, x + 0.5, y + 0.5, (HALO.outer + wider + breath * 2 + lit * 4 + star.flare * 10) * glow, 0.06 + (day ? DAY.outer : 0) + breath * 0.04 + lit * 0.06 + star.flare * 0.15, star.accent);
    disc(context, layers, x + 0.5, y + 0.5, (HALO.radius + wider + breath * 1.5 + lit * 3 + star.flare * 8) * glow, 0.16 + (day ? DAY.inner : 0) + breath * 0.08 + lit * 0.14 + star.flare * 0.3, star.accent);
  }

  // The star: a long cross in its colour, a bright core while it waits (by night; by day the core is its
  // colour too, and larger, since ink there would only read as black), its colour all through once lit.
  const arm = Math.round(6 + breath * (1 - lit) + lit * 2 + star.flare * 13);
  context.fillStyle = star.accent;
  context.fillRect(x - arm, y, arm * 2 + 1, 1);
  context.fillRect(x, y - arm, 1, arm * 2 + 1);
  context.fillRect(x - 1, y - 1, 3, 3);
  if (day) {
    context.fillRect(x - 3, y - 1, 7, 3);
    context.fillRect(x - 1, y - 3, 3, 7);
    context.fillRect(x - 2, y - 2, 5, 5);
  }
  if (lit <= 0.02) {
    if (!day) {
      context.fillStyle = ink;
      context.fillRect(x, y, 1, 1);
      context.fillRect(x - 1, y, 3, 1);
      context.fillStyle = star.accent;
    }
    for (const [dx, dy] of CORNERS) context.fillRect(x + dx, y + dy, 1, 1);
    return;
  }
  const diagonal = Math.round(2 + lit * 2 + star.flare * 6);
  for (let k = 2; k <= diagonal + 1; k++) {
    context.fillRect(x - k, y - k, 1, 1);
    context.fillRect(x + k, y - k, 1, 1);
    context.fillRect(x - k, y + k, 1, 1);
    context.fillRect(x + k, y + k, 1, 1);
  }
  for (const [dx, dy] of ring(Math.round(12 + star.flare * 9))) if (lit > 0.5 || (dx + dy) % 4 === 0) context.fillRect(x + dx, y + dy, 1, 1);
}

/** The wipe: a ring of the manifesto's colour spreading from its star, or of the lamps' from a house; the page's own paper behind it. */
function drawWipe(context: CanvasRenderingContext2D, layers: Layers, wipe: Wipe): void {
  const { centre, radius } = wipe;
  const band = 45;
  const circle = (r: number) => {
    context.beginPath();
    context.arc(centre.x, centre.y, Math.max(0, r), 0, Math.PI * 2);
  };
  const steps: [number, number, boolean][] = [
    [0, 0.25, false],
    [0.25, 0.55, false],
    [0.5, 0.5, true],
    [0.75, 0.25, true],
  ];
  for (const [inset, level, paper] of steps) {
    circle(radius - inset * band);
    if (paper) bare(context);
    const pattern = layers.patterns.get(level, wipe.accent);
    if (pattern) {
      context.fillStyle = pattern;
      context.fill();
    }
  }
  circle(radius - band);
  bare(context);
}
