// The two lights' geometry (pure maths, no DOM). The lighthouse's beam is a wedge of the sea plane around
// the tower, measured in ground units and drawn in perspective: it leaves the lamp and comes down to the
// sea at its far end, wide towards the viewer, long and flat to the sides, ever smaller towards the
// horizon, which it never passes; how far it goes in each direction is set so that its size on screen
// changes at an even pace as it turns (stepReach). It thins out along its length in nested steps, the same wherever the view is. The observatory's light is a spot in the sky, in
// world px: a narrow beam from the dome to it, and a pool there. The outlines are written into arrays the
// caller keeps, so a frame allocates nothing.

import type { Box, Point } from "./iso";
import { HORIZON } from "./world";

export interface Beam {
  origin: Point;
  /** Direction, radians (0 = +a, π/2 = +b on the ground). */
  angle: number;
  /** Half the opening, radians. */
  spread: number;
  /** Reach from the origin towards the viewer (stepReach has the other directions). */
  length: number;
  /** The lamp's height over the origin (world px): the beam leaves there and comes down to the sea where its first step ends. */
  height: number;
  /** How far each step can go in each of SHADE_STEPS directions (a row of directions a step): lamplight.ts. */
  shade?: Float32Array;
}

const TAU = Math.PI * 2;

/** An angle brought into (−π, π]. */
export function wrapAngle(angle: number): number {
  let a = angle % TAU;
  if (a <= -Math.PI) a += TAU;
  if (a > Math.PI) a -= TAU;
  return a;
}

/**
 * How far a ray from (x, y) along (dx, dy) goes before it leaves `box` for good, in lengths of (dx, dy):
 * from inside, to the edge; from outside, to the far edge it crosses. Infinity when it never meets it.
 */
export function exitOf(box: Box, x: number, y: number, dx: number, dy: number): number {
  let near = 0, far = Infinity;
  if (dx !== 0) {
    const p = (box.x - x) / dx, q = (box.x + box.width - x) / dx;
    near = Math.max(near, Math.min(p, q));
    far = Math.min(far, Math.max(p, q));
  } else if (x < box.x || x > box.x + box.width) return Infinity;
  if (dy !== 0) {
    const p = (box.y - y) / dy, q = (box.y + box.height - y) / dy;
    near = Math.max(near, Math.min(p, q));
    far = Math.min(far, Math.max(p, q));
  } else if (y < box.y || y > box.y + box.height) return Infinity;
  return far >= near ? far : Infinity;
}

/**
 * The sea plane in perspective, through the tower's foot: at the foot it moves as the town's iso drawing
 * does (one unit deeper is half a pixel up), and further out it draws together into the horizon, so the
 * two meet with no kink. A point at ground distance `depth` towards the viewer (screen pixels' measure:
 * a + b) is scaled EYE / (EYE − depth) about the vanishing point over the foot.
 */
const footY = (origin: Point) => (origin.x + origin.y) / 2;
const eyeOf = (origin: Point) => 2 * (footY(origin) - HORIZON);
/** The largest scale drawn: towards the viewer, far below any view. */
const NEAREST = 4;

/**
 * The world point `length` ground units from the origin along `angle`, written to `out`: on the sea, or,
 * with a `height`, on a straight line down from that height over the origin to the sea at `reach`. False
 * past the nearest scale (clamped there).
 */
export function seaPoint(out: Point, origin: Point, angle: number, length: number, height = 0, reach = Infinity): boolean {
  const cos = Math.cos(angle), sin = Math.sin(angle);
  const eye = eyeOf(origin);
  const deep = cos + sin;
  const most = deep > 0 ? (eye * (1 - 1 / NEAREST)) / deep : Infinity;
  const l = Math.min(length, most);
  const scale = eye / (eye - deep * l);
  out.x = origin.x - origin.y + (cos - sin) * l * scale;
  out.y = HORIZON + (footY(origin) - HORIZON - height * Math.max(0, 1 - l / reach)) * scale;
  return length <= most;
}

/** The way back: the direction and the ground distance of a world point below the horizon. */
export function seaPolar(out: { angle: number; length: number }, origin: Point, x: number, y: number): void {
  const eye = eyeOf(origin);
  const scale = Math.max(1e-6, (y - HORIZON) / (footY(origin) - HORIZON));
  const depth = eye * (1 - 1 / scale), across = (x - (origin.x - origin.y)) / scale;
  const a = (depth + across) / 2, b = (depth - across) / 2;
  out.angle = Math.atan2(b, a);
  out.length = Math.hypot(a, b);
}

/**
 * The lighthouse's cone as nested outlines, from the outside in: `keep`, the share of the negative that
 * shows from this step to the next (layers.ts cuts it so); `spread`, its share of the opening; `reach`, how
 * far it goes along the beam's middle straight at the viewer, a share of the beam's; `back` and `side`, the
 * same towards the horizon and to the sides, as it looks (stepReach). The last step, the core, is all
 * negative. The steps thin like a light does: quickly at first, then slowly, over distances of the
 * world's. Each opens from the lamp to its share of HALF_WIDTH and from there draws in to a point at its
 * reach, so in perspective the beam only gets smaller towards the horizon, runs long and flat to the
 * sides and opens towards the viewer. The stage is a window on it, and crops it.
 */
export const CONE_STEPS = [
  { keep: 1 / 16, spread: 1, reach: 1, back: 630, side: 1400 },
  { keep: 1 / 8, spread: 0.97, reach: 0.68, back: 610, side: 1330 },
  { keep: 1 / 4, spread: 0.93, reach: 0.46, back: 585, side: 1250 },
  { keep: 3 / 8, spread: 0.88, reach: 0.34, back: 555, side: 1170 },
  { keep: 1 / 2, spread: 0.83, reach: 0.26, back: 520, side: 1060 },
  { keep: 5 / 8, spread: 0.77, reach: 0.2, back: 475, side: 900 },
  { keep: 3 / 4, spread: 0.71, reach: 0.15, back: 420, side: 710 },
  { keep: 7 / 8, spread: 0.64, reach: 0.115, back: 355, side: 545 },
  { keep: 1, spread: 0.56, reach: 0.085, back: 285, side: 400 },
] as const;
/** How a step's reach falls from its middle to the sides of its opening: (1 − t²) to this power. */
const TAPER = 3;
/** Half the beam's width at its widest, on the sea (ground units). */
const HALF_WIDTH = 26;
/** To the sides the sea lies flat and a strip of it looks half as wide: there the beam is wider by this share. */
const SIDE_WIDTH = 0.45;
/** Directions round the turn at which the island's shadow on the sea is known (every half degree). */
export const SHADE_STEPS = 720;
/** An outline's rays lie on the world's own directions, this many a shade direction, with one on the beam's axis. */
const RAYS = 2;
/** The most points an outline has: the lamp and every ray between its sides. */
export const CONE_POINTS = 110;

/** Away from the viewer: 1 straight at the horizon, 0 to the sides, −1 straight at the viewer. */
const away = (angle: number) => -(Math.cos(angle) + Math.sin(angle)) * Math.SQRT1_2;

/**
 * How far a step of the cone goes along `angle` (ground units); `length` is the beam's reach at the viewer.
 * With one reach all round, perspective alone shrinks the beam to a fifth within 30 degrees of the side
 * (the owner's revision of 2026-12-22). So from the side to the horizon what is laid down is the length it
 * shows: `side` px falling to `back` by the same share for the same step away from the viewer; `back` is
 * under the eye's distance, so the sea always has a point there, below the horizon. The ground reach that
 * shows so is found back through the projection. From the side to the viewer, where the end is past every
 * frame, it grows to the beam's own.
 */
export function stepReach(origin: Point, step: number, angle: number, length: number): number {
  const { reach, back, side } = CONE_STEPS[step];
  const c = away(angle);
  if (c >= 0) return Math.SQRT1_2 / ((back / side) ** -c / side - c / eyeOf(origin));
  const flat = side * Math.SQRT1_2, t = -c;
  return flat * ((length * reach) / flat) ** (t * t * (3 - 2 * t));
}

const point: Point = { x: 0, y: 0 };

/**
 * Writes the outline of a step of the cone, in world px, into `out` (at most CONE_POINTS pairs; the rest
 * repeats the last), and returns how many points it has. `power`: the share of its length shown (the lamp
 * coming on). The rays lie on the world's own directions, not the beam's: the edge of the island's shadow
 * (beam.shade) stands still while the light turns over it.
 */
export function coneOutline(out: Float64Array, beam: Beam, step: number, power = 1): number {
  const s = CONE_STEPS[step];
  const { origin, shade, height } = beam;
  const half = beam.spread * s.spread, full = stepReach(origin, step, beam.angle, beam.length) * power;
  const wide = HALF_WIDTH * s.spread * (1 + SIDE_WIDTH * (1 - away(beam.angle) ** 2));
  // (The whole beam comes down at one slope, its middle's: ray by ray it would be warped.)
  const down = stepReach(origin, 0, beam.angle, beam.length);
  const grid = TAU / (SHADE_STEPS * RAYS);
  const axis = beam.angle / grid;
  out[0] = origin.x - origin.y;
  out[1] = footY(origin) - height;
  let n = 1;
  const last = axis + half / grid;
  for (let ray = Math.ceil(axis - half / grid); ray <= last && n < CONE_POINTS; n++) {
    const off = Math.abs(ray - axis) * grid, t = off / half;
    const opening = full * Math.max(0, 1 - t * t) ** TAPER;
    // The ray's length where it leaves a strip `wide` at the lamp and nothing at its reach.
    const strip = full > 0 ? wide / (Math.sin(off) + wide / full) : 0;
    const k = Math.floor(ray / RAYS) % SHADE_STEPS;
    const limit = shade ? shade[step * SHADE_STEPS + (k < 0 ? k + SHADE_STEPS : k)] : Infinity;
    seaPoint(point, origin, ray * grid, Math.min(limit, opening, strip), height, down);
    out[n * 2] = point.x;
    out[n * 2 + 1] = point.y;
    // The next whole direction, or the axis itself when it comes first.
    const next = Math.floor(ray) + 1;
    ray = ray < axis && next > axis ? axis : next;
  }
  for (let i = n; i < CONE_POINTS; i++) {
    out[i * 2] = out[n * 2 - 2];
    out[i * 2 + 1] = out[n * 2 - 1];
  }
  return n;
}

/** The observatory's light: where it starts and the spot of the sky it lights (world px). */
export interface SpotBeam {
  origin: Point;
  target: Point;
  /** The pool's radius. */
  radius: number;
}

/** True when the pool of light reaches `point` (`slack`: the point's own radius). The beam lights nothing. */
export function inPool(spot: SpotBeam, point: Point, slack = 0): boolean {
  return Math.hypot(point.x - spot.target.x, point.y - spot.target.y) <= spot.radius + slack;
}
