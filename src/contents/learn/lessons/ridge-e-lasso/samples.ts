// The days of Seoul as this lesson uses them, and the fits its demos and its texts compare: the plain line, the two
// prices, the strength chosen by validation. Pure (tests/unit/lesson-ridge-e-lasso.test.ts).
import file from "./data/days.json" with { type: "json" };
import { shrink } from "./model.ts";

/** By columns, as the algorithm reads them: x[j][i] is column j of day i. */
export interface Table {
  x: number[][];
  y: number[];
}
export const mean = (values: readonly number[]) => values.reduce((sum, value) => sum + value, 0) / values.length;
const pick = ({ x, y }: Table, rows: readonly number[]): Table => ({ x: x.map((column) => rows.map((i) => column[i])), y: rows.map((i) => y[i]) });

/** All the days with 24 hours of service: 352, fourteen columns, the bikes in thousands. */
export const ALL: Table = { x: file.columns.map((_, j) => file.days.map((day) => day[j])), y: file.bikes.map((n) => n / 1000) };
/** The columns by their place in the file. */
export const COLUMN = { mean: 0, highest: 1, lowest: 2, dew: 3, humidity: 4, wind: 5, gust: 6, visibility: 7, sun: 8, rain: 9, hours: 10, snow: 11, holiday: 12, weekend: 13 };

/** Random numbers from 0 to 1, always the same for the same seed (mulberry32). */
export function generator(seed: number): () => number {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 2 ** 32;
  };
}
/** `n` rows drawn to learn from, and all the others. */
export function draw(table: Table, n: number, seed: number): { seen: Table; rest: Table } {
  const order = table.y.map((_, i) => i), random = generator(seed);
  for (let i = order.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [order[i], order[j]] = [order[j], order[i]];
  }
  return { seen: pick(table, order.slice(0, n)), rest: pick(table, order.slice(n)) };
}

export interface Scale {
  middle: number;
  spread: number;
}
/** The mean and the standard deviation of each column, learnt on the days seen. */
export const scalesOf = (x: number[][]): Scale[] => x.map((column) => {
  const middle = mean(column);
  return { middle, spread: Math.sqrt(mean(column.map((value) => (value - middle) ** 2))) };
});
/** (A column that never changes says nothing: zero everywhere.) */
export const scaled = (x: number[][], scales: Scale[]): number[][] => x.map((column, j) => column.map((value) => (scales[j].spread > 1e-9 ? (value - scales[j].middle) / scales[j].spread : 0)));

/**
 * The weights with the lowest sum of squares plus `squared` times their squares, exactly: Gram and Schmidt on the
 * columns, with a row more for each weight. At 0 it is least squares; a column that says nothing new gets 0.
 * (When a column is an exact combination of the others, as in 5 of the draws from 1001 to 2000, least squares has many
 * solutions: this is one of them, and another program may give another, with other errors on the new days.)
 */
export function ridge(x: number[][], y: number[], squared: number): number[] {
  const size = x.length, left = [...y, ...x.map(() => 0)], base: number[][] = [], rows: number[][] = [];
  const dot = (a: number[], b: number[]) => a.reduce((sum, value, i) => sum + value * b[i], 0);
  const along: number[] = [];
  for (let j = 0; j < size; j++) {
    const column = [...x[j], ...x.map((_, k) => (k === j ? Math.sqrt(squared) : 0))], before = Math.sqrt(dot(column, column)), row = Array<number>(size).fill(0);
    base.forEach((other, k) => {
      const share = dot(other, column);
      rows[k][j] = share;
      other.forEach((value, i) => (column[i] -= share * value));
    });
    const length = Math.sqrt(dot(column, column)), useful = length > 1e-9 * before;
    row[j] = useful ? length : 0;
    rows.push(row);
    base.push(column.map((value) => (useful ? value / length : 0)));
    along[j] = dot(base[j], left);
    base[j].forEach((value, i) => (left[i] -= along[j] * value));
  }
  const w = Array<number>(size).fill(0);
  for (let j = size - 1; j >= 0; j--) if (rows[j][j]) w[j] = (along[j] - rows[j].reduce((sum, value, k) => (k > j ? sum + value * w[k] : sum), 0)) / rows[j][j];
  return w;
}

/**
 * Where `descend` of the model ends up, rounds and rounds later: the same steps, on the products of the columns worked
 * out once (14 × 14 of them instead of 14 × 30). `from`: weights to start from.
 */
export function settle(x: number[][], y: number[], absolute: number, squared = 0, from: number[] = x.map(() => 0)): number[] {
  const products = x.map((a) => x.map((b) => a.reduce((sum, value, i) => sum + value * b[i], 0))), pulls = x.map((a) => a.reduce((sum, value, i) => sum + value * y[i], 0));
  const w = [...from];
  for (let round = 0, moved = 1; moved > 1e-7 && round < 100_000; round++) {
    moved = 0;
    for (let j = 0; j < w.length; j++) {
      if (!products[j][j]) continue;
      let pull = pulls[j] + products[j][j] * w[j];
      for (let k = 0; k < w.length; k++) pull -= products[j][k] * w[k];
      const next = shrink(pull, absolute / 2) / (products[j][j] + squared);
      moved = Math.max(moved, Math.abs(next - w[j]));
      w[j] = next;
    }
  }
  return w;
}

export type Price = "squares" | "absolutes";
export interface Fit {
  scales: Scale[];
  /** On the common scale: thousands of bikes for each standard deviation. */
  w: number[];
  /** The mean of the bikes seen: the answer when every column is at its mean. */
  b: number;
}
/** Learns from the days seen, on their own scale. */
export function learn({ x, y }: Table, price: Price, strength: number, from?: number[]): Fit {
  const scales = scalesOf(x), z = scaled(x, scales), b = mean(y), above = y.map((value) => value - b);
  return { scales, b, w: price === "squares" || !strength ? ridge(z, above, strength) : settle(z, above, strength, 0, from) };
}
export const answers = ({ scales, w, b }: Fit, x: number[][]): number[] => {
  const z = scaled(x, scales);
  return x[0].map((_, i) => z.reduce((sum, column, j) => sum + w[j] * column[i], b));
};
/** The typical distance from the truth (RMSE), thousands of bikes. */
export const rmse = (given: readonly number[], y: readonly number[]) => Math.sqrt(mean(given.map((value, i) => (value - y[i]) ** 2)));
export const judge = (fit: Fit, { x, y }: Table) => rmse(answers(fit, x), y);

/** The strengths tried: none, then from 0.1 to 1000. */
export const STRENGTHS = [0, 0.1, 0.2, 0.5, 1, 2, 5, 10, 20, 50, 100, 200, 500, 1000];
export const FOLDS = 5;
/** Cross-validation: the error of each strength on days kept aside in turn, a fifth at a time. */
export function validate(table: Table, price: Price, strengths: readonly number[] = STRENGTHS, folds = FOLDS): number[] {
  const rows = table.y.map((_, i) => i), sums = strengths.map(() => 0);
  for (let fold = 0; fold < folds; fold++) {
    const learning = pick(table, rows.filter((i) => i % folds !== fold)), aside = pick(table, rows.filter((i) => i % folds === fold));
    let from: number[] | undefined;
    // (From the strongest: each starts where the one before ended.)
    for (let k = strengths.length - 1; k >= 0; k--) {
      const fit = learn(learning, price, strengths[k], from);
      from = fit.w;
      sums[k] += judge(fit, aside) ** 2 * aside.y.length;
    }
  }
  return sums.map((sum) => Math.sqrt(sum / rows.length));
}
export const lowest = (values: readonly number[]) => values.reduce((best, value, i) => (value <= values[best] ? i : best), 0);

/** The lesson's own draw, for the curve and for the fourteen columns. */
export const SEED = 1;

/** The dry days, the 239 of the lessons before, with nine columns: the temperature in tens of degrees, and its powers. */
export const POWERS = 9;
const dry = ALL.y.map((_, i) => i).filter((i) => !ALL.x[COLUMN.rain][i] && !ALL.x[COLUMN.snow][i]);
export const powersOf = (degrees: number): number[] => Array.from({ length: POWERS }, (_, k) => (degrees / 10) ** (k + 1));
const powers = dry.map((i) => powersOf(ALL.x[COLUMN.mean][i]));
export const DRY: Table = { x: powers[0].map((_, k) => powers.map((row) => row[k])), y: dry.map((i) => ALL.y[i]) };
export const TEN = 10;
export const TEN_DAYS = draw(DRY, TEN, SEED);
/** Only the first `n` columns. */
export const first = ({ x, y }: Table, n: number): Table => ({ x: x.slice(0, n), y });
/** The strengths tried on the curve. */
export const SOFT = [0, 0.001, 0.01, 0.02, 0.05, 0.1, 0.2, 0.5, 1, 2, 5, 10, 20, 50, 100];

/** Thirty days to learn from, 322 for the end. */
export const THIRTY = 30;
export const MONTH = draw(ALL, THIRTY, SEED);
export const only = ({ x, y }: Table, columns: readonly number[]): Table => ({ x: columns.map((j) => x[j]), y });

/** The six days of the lessons before, on the common scale: tens of degrees from the mean, thousands of bikes from the mean. */
export const SIX = { x: [-1.6, -0.6, -0.1, 0.3, 0.7, 1.3], y: [-12, -6, 0, 4, 1, 13] };
const dot = (a: readonly number[], b: readonly number[]) => a.reduce((sum, value, i) => sum + value * b[i], 0);
/** For the six days: the sum of the squared temperatures, that of the products, and the sum of squares at the bottom. */
export const SIZE = dot(SIX.x, SIX.x), PULL = dot(SIX.x, SIX.y), LEFT = dot(SIX.y, SIX.y) - PULL ** 2 / SIZE;
export const errorAt = (w: number) => LEFT + SIZE * (w - PULL / SIZE) ** 2;
export const priceAt = (w: number, price: Price, strength: number) => strength * (price === "squares" ? w * w : Math.abs(w));
/** The weight with the lowest sum of error and price. */
export const bottomOf = (price: Price, strength: number) => (price === "squares" ? PULL / (SIZE + strength) : shrink(PULL, strength / 2) / SIZE);

/** Two columns of the thirty days that say different things, for a map with a weight along each side. */
export const PAIR = [COLUMN.highest, COLUMN.hours];
const pair = only(MONTH.seen, PAIR), pairX = scaled(pair.x, scalesOf(pair.x)), pairY = pair.y.map((value) => value - mean(pair.y));
/** Without a brake: the lowest point of the map. */
export const FREE = ridge(pairX, pairY, 0);
const AA = dot(pairX[0], pairX[0]), AB = dot(pairX[0], pairX[1]), BB = dot(pairX[1], pairX[1]), LOST = dot(pairY, pairY) - FREE[0] * dot(pairX[0], pairY) - FREE[1] * dot(pairX[1], pairY);
/** The sum of squares above the lowest, for the two weights. */
export const above = ([a, b]: readonly number[]): number => AA * (a - FREE[0]) ** 2 + 2 * AB * (a - FREE[0]) * (b - FREE[1]) + BB * (b - FREE[1]) ** 2;
export const pairError = (w: readonly number[]) => Math.sqrt((LOST + above(w)) / pairY.length);
/** The points as far up as `height` from the lowest: an ellipse around it. */
export const ring = (height: number): number[][] => Array.from({ length: 121 }, (_, i) => {
  const turn = (2 * Math.PI * i) / 120, [x, y] = [Math.cos(turn), Math.sin(turn)], far = Math.sqrt(height / (AA * x * x + 2 * AB * x * y + BB * y * y));
  return [FREE[0] + far * x, FREE[1] + far * y];
});
export const spent = ([a, b]: readonly number[], price: Price) => (price === "squares" ? Math.hypot(a, b) : Math.abs(a) + Math.abs(b));
/** The lowest point among those that cost no more than `budget`: inside a circle, or inside a square on its corner. */
export function touch(price: Price, budget: number): number[] {
  if (spent(FREE, price) <= budget) return FREE;
  if (price === "squares") {
    let [low, high] = [0, 1e7];
    for (let i = 0; i < 200; i++) {
      const strength = (low + high) / 2;
      if (spent(ridge(pairX, pairY, strength), price) > budget) low = strength;
      else high = strength;
    }
    return ridge(pairX, pairY, high);
  }
  // Along each side the height is a parabola: its lowest point, or the corner it would go beyond.
  const corners = [[budget, 0], [0, budget], [-budget, 0], [0, -budget], [budget, 0]];
  const sides = corners.slice(1).map((to, i) => {
    const from = corners[i], [da, db] = [to[0] - from[0], to[1] - from[1]], [a, b] = [from[0] - FREE[0], from[1] - FREE[1]];
    const along = budget ? -(AA * a * da + AB * (a * db + b * da) + BB * b * db) / (AA * da * da + 2 * AB * da * db + BB * db * db) : 0;
    return along <= 0 ? from : along >= 1 ? to : [from[0] + along * da, from[1] + along * db];
  });
  return sides.reduce((best, w) => (above(w) < above(best) ? w : best));
}

/** Five of the columns, for the steps of the algorithm: on their scale, with the bikes counted from their mean. */
export const FIVE = [COLUMN.highest, COLUMN.humidity, COLUMN.wind, COLUMN.sun, COLUMN.hours];
const five = only(MONTH.seen, FIVE);
export const FIVE_DAYS: Table = { x: scaled(five.x, scalesOf(five.x)), y: five.y.map((value) => value - mean(five.y)) };

/** Twenty draws, and which columns the lasso keeps in each. The brake grows with the days: 50 every thirty. */
export const DRAWS = 20;
export const kept = (days: number, from = 1): boolean[][] => Array.from({ length: DRAWS }, (_, i) => learn(draw(ALL, days, from + i).seen, "absolutes", (50 * days) / THIRTY).w.map((w) => w !== 0));
