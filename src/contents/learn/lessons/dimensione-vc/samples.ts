// What the demos show: the points of each, the wave that gives any colouring, the penguins with the price of
// flexibility, and the experiment with the labels tossed by a coin. Pure (tests/unit/lesson-dimensione-vc.test.ts).
import data from "./data/penguins.json" with { type: "json" };
import { lineRule, type Place, type Rule } from "./rules.ts";

/** The points to part by hand: the first three, or all four. */
export const CORNERS: Place[] = [{ x: -2, y: -1.4 }, { x: 2.2, y: -1 }, { x: 1.2, y: 1.6 }, { x: -1.8, y: 1.1 }];
/** The line at `shift` from the centre, towards `angle` (degrees): beyond it the points are full. */
export function lineAt(angle: number, shift: number): Rule {
  const turn = (angle * Math.PI) / 180;
  return lineRule(Math.cos(turn), Math.sin(turn), shift);
}

export type Layout = "scattered" | "row" | "diamond";
const place = ([x, y]: number[]): Place => ({ x, y });
/** Scattered: the fourth inside the triangle of the first three. In a diamond: no point between the others. */
const SCATTERED = [[-3, -2], [3, -1], [1, 3], [0, 0], [-2, 2]], DIAMOND = [[-1, 3], [3, 1], [1, -3], [-3, -1], [0, 0]];
/** In a row: along the diagonal, as far apart as whole numbers allow. */
const ROW: Record<number, number[]> = { 1: [0], 2: [-2, 2], 3: [-3, 0, 3], 4: [-3, -1, 1, 3], 5: [-2, -1, 0, 1, 2] };
export function placesOf(layout: Layout, n: number): Place[] {
  if (layout === "row") return ROW[n].map((at) => ({ x: at, y: at }));
  return (layout === "diamond" ? DIAMOND : SCATTERED).slice(0, n).map(place);
}

/** Four points on a line, each halfway to 0 from the one before. */
export const HALVES = [1 / 2, 1 / 4, 1 / 8, 1 / 16];
/** Full where the wave sin(kπx) is above zero. */
export const waveColouring = (k: number, xs: readonly number[] = HALVES) => xs.map((x) => (Math.sin(k * Math.PI * x) > 0 ? "1" : "0")).join("");
/** The k that gives a colouring: 1, and 2, 4, 8, 16 more for the points that are to be empty. */
export const waveFor = (colouring: string) => [...colouring].reduce((k, digit, i) => k + (digit === "0" ? 2 ** (i + 1) : 0), 1);

export interface Penguin {
  /** Body mass, g. */
  mass: number;
  /** Bill length and depth, mm. */
  x: number;
  y: number;
  /** 1 male, 0 female. */
  sex: number;
}
export const PENGUINS: Penguin[] = data.mass.map((mass, i) => ({ mass, x: data.length[i], y: data.depth[i], sex: data.sex[i] === "M" ? 1 : 0 }));
/** The order of "Valutare un modello", with its same draw: 67 penguins put aside, 66 for validation, 200 to learn from. */
function shuffle(penguins: readonly Penguin[]): Penguin[] {
  let ticket = 1;
  const drawn = penguins.map((penguin) => ({ penguin, ticket: (ticket = (ticket * 48271) % 2147483647) }));
  return drawn.sort((a, b) => a.ticket - b.ticket).map(({ penguin }) => penguin);
}
const mixed = shuffle(PENGUINS), rest = shuffle(mixed.slice(67));
export const VALIDATION = rest.slice(0, 66), TRAINING = rest.slice(66);

/** That lesson's model: m equal intervals of body mass, and in each the more common sex. */
export const KNOB = [1, 2, 4, 8, 16, 32, 64, 128];
const intervalOf = (mass: number, m: number) => Math.floor(((mass - 2500) / 4000) * m);
function common(group: readonly Penguin[], tie: number): number {
  const males = group.filter(({ sex }) => sex === 1).length, females = group.length - males;
  return males === females ? tie : Number(males > females);
}
function answersOf(seen: readonly Penguin[], m: number): number[] {
  const usual = common(seen, 0);
  return Array.from({ length: m }, (_, b) => common(seen.filter(({ mass }) => intervalOf(mass, m) === b), usual));
}
const mistakes = (judged: readonly Penguin[], answers: readonly number[]) => judged.filter(({ mass, sex }) => answers[intervalOf(mass, answers.length)] !== sex).length;

/** Out of the 66 penguins of the validation, how many each m gets wrong after learning from the 200. */
export const VALIDATED = KNOB.map((m) => mistakes(VALIDATION, answersOf(TRAINING, m)));

export const RISK = 0.05;
/** How far the error on new cases can be from the one seen, except with probability `risk`: m intervals are 2^m rules. */
export const priceOf = (m: number, n: number, risk = RISK) => Math.sqrt((m * Math.LN2 + Math.log(2 / risk)) / (2 * n));
export interface Cost {
  m: number;
  /** How many of the penguins seen it gets wrong. */
  errors: number;
  /** From 0 to 1. */
  seen: number;
  price: number;
  sum: number;
}
/** How many penguins to learn from: the first of those 200, or all there are. */
export const SIZES = [25, 100, 200, 333];
export function costs(n: number, risk = RISK): Cost[] {
  const seen = n > TRAINING.length ? PENGUINS : TRAINING.slice(0, n);
  return KNOB.map((m) => {
    const errors = mistakes(seen, answersOf(seen, m)), price = priceOf(m, n, risk);
    return { m, errors, seen: errors / n, price, sum: errors / n + price };
  });
}
export const COSTS = new Map(SIZES.map((n) => [n, costs(n)]));
/** The place in the knob of the lowest sum. */
export const best = (all: readonly Cost[]) => all.reduce((low, { sum }, i) => (sum < all[low].sum ? i : low), 0);

/** Random numbers from 0 to 1, always the same for the same seed (mulberry32). */
function random(seed: number): () => number {
  let state = seed;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let mix = Math.imul(state ^ (state >>> 15), state | 1);
    mix ^= mix + Math.imul(mix ^ (mix >>> 7), mix | 61);
    return ((mix ^ (mix >>> 14)) >>> 0) / 4294967296;
  };
}

/** The experiment: learn from 100 penguins, their sex or a coin's answer, and be judged on the other 233. */
export type Labels = "sex" | "coin";
export type Learner = "line" | "neighbour";
export const SEEN = TRAINING.slice(0, 100), NEW = PENGUINS.filter((penguin) => !SEEN.includes(penguin));
const spread = (values: number[]) => {
  const mean = values.reduce((sum, value) => sum + value, 0) / values.length;
  return { mean, scale: Math.sqrt(values.reduce((sum, value) => sum + (value - mean) ** 2, 0) / values.length) };
};
const across = spread(SEEN.map(({ x }) => x)), down = spread(SEEN.map(({ y }) => y));
/** Both measures on the same scale, worked out on the penguins seen. */
const scaled = ({ x, y }: Place): Place => ({ x: (x - across.mean) / across.scale, y: (y - down.mean) / down.scale });

/**
 * The line that gets the fewest of these points wrong. A line can be moved until it touches two of the points without
 * changing an answer on the way: so it is enough to try the lines through every two, a hair to one side or the other of each.
 */
export function bestLine(points: readonly Place[], labels: readonly number[]): { a: number; b: number; c: number; errors: number } {
  const HAIR = 1e-6, n = points.length;
  let best = { a: 0, b: 0, c: 0, errors: n + 1 };
  for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) {
    const p = points[i], q = points[j], dx = q.x - p.x, dy = q.y - p.y, long = Math.hypot(dx, dy);
    if (!long) continue;
    for (const [up, on] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) {
      // (The two places a hair away, across the line, and the line through them.)
      const x0 = p.x - (up * HAIR * dy) / long, y0 = p.y + (up * HAIR * dx) / long, x1 = q.x - (on * HAIR * dy) / long, y1 = q.y + (on * HAIR * dx) / long;
      const a = y0 - y1, b = x1 - x0, c = a * x0 + b * y0;
      let errors = 0;
      for (let k = 0; k < n; k++) if (Number(a * points[k].x + b * points[k].y > c) !== labels[k]) errors++;
      if (errors < best.errors) best = { a, b, c, errors };
      if (n - errors < best.errors) best = { a: -a, b: -b, c: -c, errors: n - errors };
    }
  }
  return best;
}
function nearest(points: readonly Place[], { x, y }: Place): number {
  let best = 0, least = Infinity;
  points.forEach((point, i) => {
    const far = (point.x - x) ** 2 + (point.y - y) ** 2;
    if (far < least) [best, least] = [i, far];
  });
  return best;
}
export interface Trial {
  /** Of the penguins seen, in their order: what the model learns from. */
  labels: number[];
  answer(place: Place): number;
  /** Out of 100 seen and 233 new. */
  seen: number;
  fresh: number;
}
/** A toss for each penguin, in the order of the file. */
export function tossed(seed = 1): Map<Penguin, number> {
  const draw = random(seed);
  return new Map(PENGUINS.map((penguin) => [penguin, Number(draw() < 0.5)]));
}
export function trial(labels: Labels, learner: Learner, coins = tossed()): Trial {
  const labelOf = (penguin: Penguin) => (labels === "sex" ? penguin.sex : coins.get(penguin)!);
  const points = SEEN.map(scaled), known = SEEN.map(labelOf);
  const line = learner === "line" ? bestLine(points, known) : null;
  const answer = (place: Place) => {
    const at = scaled(place);
    return line ? Number(line.a * at.x + line.b * at.y > line.c) : known[nearest(points, at)];
  };
  const wrong = (penguins: readonly Penguin[]) => penguins.filter((penguin) => answer(penguin) !== labelOf(penguin)).length;
  return { labels: known, answer, seen: wrong(SEEN), fresh: wrong(NEW) };
}
