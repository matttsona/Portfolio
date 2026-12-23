// One frame of the open sea (/404), on a canvas that is empty where the paper is bare: the sky, the waves with
// the moon's path, the wake, the light's veil over the water, the lighthouse on the horizon; then the digits
// and the boat that drifts in and out between them. Only ink is drawn, so turning a part of the picture over
// is one fill ("xor"): ink where there was none, none where there was. The lamp alone has a colour.
import { ANCHOR } from "../hub/harbour/art/boats";
import { SEA_FRAMES } from "../hub/harbour/art/sea";
import type { PatternCache } from "../hub/harbour/dither";
import { drawMoonPath, drawWaves, type View } from "../hub/harbour/render";
import { HORIZON } from "../hub/harbour/world";
import type { Art, Figure } from "./art";
import type { Digits } from "./digits";
import type { Place, Rect } from "./layout";
import { flashOf, lightAt, LIT, shines, VEIL, veilOutline, type Light } from "./light";
import type { Wake } from "./wake";

export interface Scenery {
  place: Place;
  art: Art;
  sea: CanvasPattern[][];
  patterns: PatternCache;
  digits: Digits;
  wake: Wake;
  /** The light over the sea, and the step of its turn it was drawn for. */
  veil: { canvas: HTMLCanvasElement; made: number; bands: Rect[] };
  ink: string;
  warm: string;
  day: boolean;
}

export interface Moment {
  /** Ambient seconds. */
  time: number;
  /** The light's, or none yet. */
  light: Light | null;
  /** Seconds since the letters began to come. */
  letters: number;
}

/** The veil is drawn in so many steps to a turn: 15 a second. */
const VEILS = 180;

/** Seconds the boat takes from one side to the other. */
const CROSSING = 75;
/** Where it is at the start, as a share of its way: in the first stretch of water between two digits. */
const SETS_OUT = 0.3;

/** The sky, the sea and the lighthouse. */
export function drawSea(context: CanvasRenderingContext2D, scenery: Scenery, time: number): void {
  const { place, art, sea, ink } = scenery, { cols, rows, horizon, moon, tower } = place;
  const top = HORIZON - horizon, frame = Math.floor(time * 5) % SEA_FRAMES;
  context.imageSmoothingEnabled = false;
  context.clearRect(0, 0, cols, rows);
  context.drawImage(art.sky, 0, 0);
  // From here to the light the rows are the harbour's world's: the waves are laid out from its horizon.
  context.setTransform(1, 0, 0, 1, 0, -top);
  context.fillStyle = ink;
  for (const s of art.twinkles) {
    const v = Math.sin(time * (1.3 + (s.phase % 1.7)) + s.phase * 7);
    if (v < -0.2) continue;
    context.fillRect(s.x, s.y, 1, 1);
    if (s.size === 2 && v > 0.6) {
      context.fillRect(s.x - 1, s.y, 3, 1);
      context.fillRect(s.x, s.y - 1, 1, 3);
    }
  }
  const view: View = { x: 0, y: top, w: cols, h: rows };
  drawWaves(context, sea, view, frame);
  if (moon) drawMoonPath(context, sea, moon.x, top + rows, frame, time, true);
  context.setTransform(1, 0, 0, 1, 0, 0);
  const { width, height } = art.tower.ink;
  stand(context, art.tower, tower.x - (width >> 1), horizon - height + 1, 0);
}

/** What passes over the water: the wake, and the light's veil. */
export function drawPassing(context: CanvasRenderingContext2D, scenery: Scenery, { light }: Moment): void {
  const { place, patterns, wake, ink } = scenery, { cols, rows, horizon } = place;
  wake.draw(context, ink, horizon);

  if (!light || !shines(light)) return;
  const { veil } = scenery, moment = Math.round((light.angle * VEILS) / (Math.PI * 2));
  if (veil.made !== moment) {
    veil.made = moment;
    const pen = veil.canvas.getContext("2d")!, far = Math.max(cols * 1.4, (rows - horizon) * 2.6), at = { ...light, angle: (moment / VEILS) * Math.PI * 2 };
    pen.setTransform(1, 0, 0, 1, 0, 0);
    pen.clearRect(0, 0, cols, rows - horizon);
    pen.setTransform(1, 0, 0, 1, 0, -horizon);
    veil.bands = bandsOf([light.x, light.y, ...veilOutline(at, 0, far)], cols, horizon, rows);
    VEIL.forEach(({ keep }, k) => {
      const pattern = patterns.get(keep, ink);
      if (!pattern) return;
      pen.fillStyle = pattern;
      pen.beginPath();
      for (const step of [k, k + 1]) {
        if (step === VEIL.length) continue;
        const points = veilOutline(at, step, far);
        pen.moveTo(light.x, light.y);
        for (let i = 0; i < points.length; i += 2) pen.lineTo(points[i], points[i + 1]);
        pen.closePath();
      }
      pen.fill("evenodd");
    });
  }
  context.globalCompositeOperation = "xor";
  for (const { left, top, right, bottom } of veil.bands) context.drawImage(veil.canvas, left, top - horizon, right - left, bottom - top, left, top, right - left, bottom - top);
  context.globalCompositeOperation = "source-over";
}

/** The stretches of sea an outline (x and y in turn) lies on, a band of rows at a time: turning over costs much a pixel. */
function bandsOf(outline: number[], cols: number, from: number, to: number): Rect[] {
  const bands: Rect[] = [], n = outline.length / 2, high = Math.max(8, Math.ceil((to - from) / 12));
  for (let top = from; top < to; top += high) {
    const bottom = Math.min(to, top + high);
    let left = cols, right = 0;
    for (let i = 0; i < n; i++) {
      const x = outline[i * 2], y = outline[i * 2 + 1], j = (i + 1) % n, dx = outline[j * 2] - x, dy = outline[j * 2 + 1] - y;
      if (Math.max(y, y + dy) < top || Math.min(y, y + dy) > bottom) continue;
      for (const edge of [top, bottom]) {
        const at = x + dx * (dy ? Math.max(0, Math.min(1, (edge - y) / dy)) : edge === top ? 0 : 1);
        left = Math.min(left, at);
        right = Math.max(right, at);
      }
    }
    left = Math.max(0, Math.floor(left) - 1);
    right = Math.min(cols, Math.ceil(right) + 1);
    if (right > left) bands.push({ left, top, right, bottom });
  }
  return bands;
}

/** A figure in its place: it hides what is behind it. In the light it is turned over. */
function stand(context: CanvasRenderingContext2D, { ink, body }: Figure, x: number, y: number, lit: number): void {
  if (lit < LIT.length / 2) {
    context.globalCompositeOperation = "destination-out";
    context.drawImage(body, x, y);
    context.globalCompositeOperation = "source-over";
  } else {
    context.drawImage(body, x, y);
    context.globalCompositeOperation = "xor";
  }
  context.drawImage(ink, x, y);
  context.globalCompositeOperation = "source-over";
}

/** By day the lamp needs more of its colour to be seen on light paper. */
const GLOW = { day: [[7, 5 / 16], [4, 9 / 16]], night: [[5.5, 2 / 16], [3, 5 / 16]] } as const;

/** The only colour: the lamp, and its flash as it passes. */
export function drawLamp(context: CanvasRenderingContext2D, scenery: Scenery, light: Light | null): void {
  if (!light) return;
  const { place, art, warm, patterns, day } = scenery, { tower, horizon, unit } = place;
  const x = tower.x + art.lamp.x, y = horizon + art.lamp.y, flash = flashOf(light), px = (css: number) => Math.max(1, Math.round(css / unit));
  for (const [radius, level] of day ? GLOW.day : GLOW.night) {
    const pattern = patterns.get(level + flash * 0.25, warm);
    if (!pattern) continue;
    context.fillStyle = pattern;
    context.beginPath();
    context.arc(x + 0.5, y + 0.5, (radius * (1 + flash * 0.6)) / unit, 0, Math.PI * 2);
    context.fill();
  }
  context.fillStyle = warm;
  context.fillRect(x - px(1), y - px(1), px(1) * 2 + 1, px(1) * 2 + 1);
  if (flash < 0.05) return;
  const arm = px(3 + flash * 8);
  context.fillRect(x - arm, y, arm * 2 + 1, px(1));
  context.fillRect(x, y - (arm >> 1), px(1), (arm >> 1) * 2 + 1);
}

const litAt = ({ place }: Scenery, { light }: Moment) => (x: number) => (light ? lightAt(light, x, place.digits.foot) : 0);

/** The boat, and whether it is in front of the digits just now: nothing is drawn until `draw`. */
function boatOf(context: CanvasRenderingContext2D, scenery: Scenery, moment: Moment): { front: boolean; draw(): void } {
  const { place, digits, art } = scenery, { foot } = place.digits, { time } = moment, lit = litAt(scenery, moment);
  // The boat goes from side to side and back, behind a digit, in front of the next: it changes between two.
  const reach = digits.reach, there = (time / CROSSING + SETS_OUT) % 2, back = there > 1;
  const margin = 40 / place.unit, x = reach.left - margin + (reach.right - reach.left + margin * 2) * (back ? 2 - there : there);
  const lane = [0, 1].findIndex((i) => x < (digits.span(i).right + digits.span(i + 1).left) / 2), at = lane < 0 ? 2 : lane;
  const front = at !== 1, y = foot + Math.round((front ? 7 : -5) / place.unit);
  const boat = art.boat[Math.floor(time * 2.1) % art.boat.length];
  return {
    front,
    draw() {
      // (Its picture sails to the right.)
      context.save();
      if (back) context.setTransform(-1, 0, 0, 1, Math.round(x) * 2, 0);
      stand(context, boat, Math.round(x) - ANCHOR.x, y - ANCHOR.y, lit(x));
      context.restore();
    },
  };
}

/** The boat alone: while the sea composes itself it is a part of it, and comes with it. */
export function drawBoat(context: CanvasRenderingContext2D, scenery: Scenery, moment: Moment): void {
  if (scenery.place.digits.height >= 4) boatOf(context, scenery, moment).draw();
}

/** What floats, from the back to the front; `boat`: false while the sea has it (drawBoat). */
export function drawFloating(context: CanvasRenderingContext2D, scenery: Scenery, moment: Moment, boat = true): void {
  const { place, digits } = scenery;
  if (place.digits.height < 4) return;
  const lit = litAt(scenery, moment), sails = boat ? boatOf(context, scenery, moment) : null;
  if (sails && !sails.front) sails.draw();
  if (moment.letters > 0) for (const i of [0, 1, 2]) digits.draw(context, i, moment.time, moment.letters, lit);
  if (sails?.front) sails.draw();
}
