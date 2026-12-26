// What the demos count and time: the tables drawn for the race, how much work each method takes, when a descent may stop,
// and the two columns that look more and more alike. Nothing here touches the page.
import days from "./data/days.json" with { type: "json" };
import settings from "./data/settings.json" with { type: "json" };
import { addRow, atRightAngles, byFormula, eliminate, emptySums, goBack, step, type Sums, turned } from "./model.ts";

/** Numbers from 0 to 1, always the same for the same seed (mulberry32). */
export function generator(seed: number): () => number {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 2 ** 32;
  };
}
/** Draws from the bell curve with mean 0 and standard deviation 1, two at a time (Box and Muller). */
export function bell(seed: number): () => number {
  const random = generator(seed);
  let other: number | null = null;
  return () => {
    if (other !== null) {
      const value = other;
      other = null;
      return value;
    }
    const far = Math.sqrt(-2 * Math.log(1 - random())), angle = 2 * Math.PI * random();
    other = far * Math.sin(angle);
    return far * Math.cos(angle);
  };
}

// ---- How many multiplications and divisions ----

/** The formula: the sums, row by row, and then the equations. */
export const workOfSums = (rows: number, columns: number) => (rows * columns * (columns + 3)) / 2;
export const workOfSolving = (columns: number) => (columns * (columns * columns + 9 * columns - 4)) / 6;
export const workOfFormula = (rows: number, columns: number) => workOfSums(rows, columns) + workOfSolving(columns);
/** A step of the descent that reads so many rows. (And the one that turns the rate into a move.) */
export const workOfStep = (rows: number, columns: number) => 2 * rows * columns + columns;
/** The columns at right angles: the lengths, the divisions, what is taken away; then the way back. */
export const workOfAngles = (rows: number, columns: number) => rows * columns * (columns + 3) + (columns * (columns + 1)) / 2;
/** The descent that remembers: once to begin, then so many steps. */
export const workOfRemembering = (rows: number, columns: number, steps: number) => rows * columns + steps * (2 * rows * columns + 2 * rows + 4 * columns + 2);
/** Rows of a small batch, in the count. */
export const BATCH = 32;
/** How many numbers the formula keeps, whatever the rows. */
export const sumsKept = (columns: number) => (columns * (columns + 3)) / 2;

// ---- The race ----

/** The columns: with nothing in common, or each like the one before it. */
export const LIKE = { loose: 0, alike: 0.8 };
export type Kind = keyof typeof LIKE;
/** When a descent may stop: as good as the formula on new rows but for 1%, or the same numbers to a millionth. */
export type Rule = "rough" | "exact";
export const RULES: Rule[] = ["rough", "exact"];
export const SLACK = 0.01, CLOSE = 1e-6;
export const SIZES = { rows: [[1000, 20], [10_000, 20], [100_000, 20]], columns: [[2000, 20], [2000, 100], [2000, 500]] } as const;
export type Grows = keyof typeof SIZES;

export interface Table {
  rows: number[][];
  y: number[];
  /** The weights the answers were made with. */
  truth: number[];
  kind: Kind;
}
/** Every column has mean 0 and standard deviation 1; the answer is their weighted sum, and a chance error as large as one column. */
export function* drawing(kind: Kind, rows: number, columns: number, seed: number): Generator<undefined, Table> {
  const next = bell(seed), like = LIKE[kind], own = Math.sqrt(1 - like * like), truth = Array.from({ length: columns }, next);
  const table: Table = { rows: [], y: [], truth, kind };
  for (let i = 0; i < rows; i++) {
    const row = new Array<number>(columns);
    let answer = 0;
    for (let j = 0; j < columns; j++) {
      row[j] = j ? like * row[j - 1] + own * next() : next();
      answer += row[j] * truth[j];
    }
    table.rows.push(row);
    table.y.push(answer + next());
    if (i % 500 === 499) yield;
  }
  return table;
}
/** Runs it to its end at once. */
export function whole<T>(work: Generator<unknown, T>): T {
  for (;;) {
    const { done, value } = work.next();
    if (done) return value;
  }
}
export const draw = (kind: Kind, rows: number, columns: number, seed: number) => whole(drawing(kind, rows, columns, seed));

/** The mean squared error to be expected on new rows: exact, since the draw is ours. 1 is the chance error, that nobody can foresee. */
export function onNewRows(weights: readonly number[], { truth, kind }: Pick<Table, "truth" | "kind">): number {
  const like = LIKE[kind];
  let through = 0, sum = 1;
  for (let j = weights.length - 1; j >= 0; j--) {
    through = weights[j] - truth[j] + like * through;
    sum += through * through * (j ? 1 - like * like : 1);
  }
  return sum;
}
/** Has it arrived? `best`: the weights of the formula. */
export function arrival(rule: Rule, best: readonly number[], table: Pick<Table, "truth" | "kind">): (weights: readonly number[]) => boolean {
  if (rule === "exact") return (weights) => weights.every((weight, j) => Math.abs(weight - best[j]) < CLOSE);
  const most = (1 + SLACK) * onNewRows(best, table);
  return (weights) => onNewRows(weights, table) <= most;
}

/** How a descent goes: rows for each step (all of them, if left out), and a rate that halves after `patience` steps, then goes on falling. */
export interface How {
  rate: number;
  size?: number;
  patience?: number;
}
/** Goes down from zero, one step at a time, round after round over the rows. */
export function* descending({ rows, y }: Pick<Table, "rows" | "y">, { rate, size = rows.length, patience = Infinity }: How): Generator<number[], never> {
  const weights = rows[0].map(() => 0), rounds = Math.floor(rows.length / size);
  for (let t = 0; ; t++) {
    const from = (t % rounds) * size;
    step(rows, y, weights, rate / (1 + t / patience), from, from + size);
    yield weights;
  }
}
/** The formula, in pieces: some rows, some equations. */
export function* solving({ rows, y }: Pick<Table, "rows" | "y">): Generator<undefined, number[]> {
  const sums = emptySums(rows[0].length), piece = Math.max(1, Math.round(200_000 / rows[0].length ** 2));
  for (let i = 0; i < rows.length; i++) {
    addRow(sums, rows[i], y[i]);
    if (i % piece === piece - 1) yield;
  }
  for (let p = 0; p < sums.answers.length - 1; p++) {
    eliminate(sums, p);
    if (p % 8 === 7) yield;
  }
  return goBack(sums);
}
type Tuned = Record<Kind, Record<string, { descent: Record<Rule, number>; batches: Record<Rule, { size: number; rate: number; patience: number }> }>>;
/** The rates chosen on other draws (tests/unit/counts-formula-esatta-o-discesa.ts). */
export function settingsOf(kind: Kind, [rows, columns]: readonly [number, number], rule: Rule): { descent: How; batches: How } {
  const { descent, batches } = (settings as unknown as Tuned)[kind][`${rows}x${columns}`];
  return { descent: { rate: descent[rule] }, batches: batches[rule] };
}

// ---- Two columns more and more alike ----

/** The answers are made with these two, without errors: the right ones are known. */
export const RIGHT = [2, 3], ROWS = 20;
/** `far`: how different the two columns are, 1 or less. `unit`: the second is written in a unit so many times smaller. */
export interface Twins {
  rows: number[][];
  y: number[];
  right: number[];
}
export function twins(far: number, unit: number, seed: number): Twins {
  const next = bell(seed), pairs = Array.from({ length: ROWS }, () => {
    const first = next();
    return [first, first + far * next()];
  });
  return { rows: pairs.map(([a, b]) => [a, b * unit]), y: pairs.map(([a, b]) => a * RIGHT[0] + b * RIGHT[1]), right: [RIGHT[0], RIGHT[1] / unit] };
}
/** The digits that are right, from 0 to 16: 3 if the worst weight is off by a thousandth of itself. */
export function digits(weights: readonly number[], right: readonly number[]): number {
  const off = Math.max(...weights.map((weight, j) => Math.abs(weight / right[j] - 1)));
  return Number.isFinite(off) ? Math.max(0, Math.min(16, -Math.log10(Math.max(off, 1e-16)))) : 0;
}
/** A table of two columns stretches an arrow of length 1 to a length between these two: the largest, the smallest. */
export function stretches(rows: readonly number[][]): [number, number] {
  const length = (values: readonly number[]) => Math.sqrt(values.reduce((sum, value) => sum + value * value, 0)), [first, second] = turned(rows);
  // (What the second column has of its own is found before squaring: by difference of squares it would be lost.)
  const long = length(first), along = first.reduce((sum, value, i) => sum + (value / long) * second[i], 0), own = length(second.map((value, i) => value - (along * first[i]) / long));
  const all = long * long + along * along + own * own, most = Math.sqrt((all + Math.sqrt(Math.max(0, all * all - (2 * long * own) ** 2))) / 2);
  return [most, (long * own) / most];
}
/** The condition number: how many times the largest stretch is the smallest. */
export const conditionOf = (rows: readonly number[][]) => {
  const [most, least] = stretches(rows);
  return most / least;
};
/**
 * Steps of the descent to `wanted` right digits, worked out and not taken: they can be billions. The rate is the best
 * there is for this valley. It takes both stretches, so only we can have it. At each step what is missing across and what is missing along the
 * valley shrink by the same share, and the one across changes side: so the even steps are looked at apart from the odd.
 * (The calculations are taken as exact. The unit test takes the steps one by one, up to a million.)
 */
export function stepsTo(wanted: number, { rows, y, right }: Twins): number {
  const { pairs: [[aa, ab], [, bb]] } = rows.reduce((sums, row, i) => (addRow(sums, row, y[i]), sums), emptySums(2));
  const wide = conditionOf(rows) ** 2, shrinks = Math.log1p(-2 / (wide + 1)), angle = Math.atan2(2 * ab, aa - bb) / 2, across = [Math.cos(angle), Math.sin(angle)], along = [-across[1], across[0]];
  const part = (way: number[]) => way[0] * right[0] + way[1] * right[1], [a, b] = [part(across), part(along)];
  return Math.min(...[1, -1].map((side) => {
    const needed = Math.max(...right.map((weight, j) => Math.log((10 ** -wanted * Math.abs(weight)) / Math.abs(side * a * across[j] + b * along[j])) / shrinks));
    const steps = Math.max(0, Math.ceil(needed));
    return side === 1 ? steps + (steps % 2) : steps + 1 - (steps % 2);
  }));
}
/** The one in the middle, or the upper of the two in the middle. */
export const middle = (all: readonly number[]) => all.toSorted((a, b) => a - b)[Math.floor(all.length / 2)];
/** What the two exact ways find, and their right digits. */
export function solved({ rows, y, right }: Twins) {
  const formula = byFormula(rows, y), angles = atRightAngles(turned(rows), y);
  return { formula: { weights: formula, digits: digits(formula, right) }, angles: { weights: angles, digits: digits(angles, right) } };
}

/** The draws of `twins` whose middle the lesson gives, and for each of them the condition number, the digits, the steps to three digits. */
export const DRAWS = 101;
export function valley(far: number, unit: number, from = 1) {
  const all = Array.from({ length: DRAWS }, (_, i) => twins(far, unit, from + i)), found = all.map(solved);
  return {
    condition: middle(all.map(({ rows }) => conditionOf(rows))), steps: middle(all.map((table) => stepsTo(3, table))),
    formula: middle(found.map(({ formula }) => formula.digits)), angles: middle(found.map(({ angles }) => angles.digits)),
  };
}

// ---- The days of Seoul ----

/** One row a day: the 1 of the intercept, the mean temperature (°C), the sun (MJ/m²). The answer: the bikes rented, in thousands. */
export const DAYS = { rows: days.rows.map(([temperature, sun]) => [1, temperature, sun]), y: days.rows.map(([, , bikes]) => bikes) };
/** After how many days the table of the sums is shown. */
const STOPS = [1, 2, 3, 10, 100, DAYS.rows.length];
export interface Moment extends Sums {
  kind: "day" | "days" | "eliminate" | "back";
  /** Days read, equation used, or weight found. */
  at: number;
  weights: (number | null)[];
}
/** The formula at work: the sums grow, then the unknowns go away one at a time, then the weights come back from the last. */
export function* atWork(): Generator<Moment> {
  const sums = emptySums(3), none = [null, null, null];
  for (let i = 0; i < DAYS.rows.length; i++) {
    addRow(sums, DAYS.rows[i], DAYS.y[i]);
    if (STOPS.includes(i + 1)) yield { ...structuredClone(sums), kind: i < 3 ? "day" : "days", at: i + 1, weights: none };
  }
  for (let p = 0; p < 2; p++) {
    eliminate(sums, p);
    yield { ...structuredClone(sums), kind: "eliminate", at: p, weights: none };
  }
  const weights = goBack(sums);
  for (let i = 2; i >= 0; i--) yield { ...sums, kind: "back", at: i, weights: weights.map((weight, j) => (j < i ? null : weight)) };
}

// ---- The six days ----

/** The six days of the lessons before, with the temperature in tens of degrees above their mean, 10. */
export const SIX = { degrees: [-6, 4, 9, 13, 17, 23], y: [6, 12, 18, 22, 19, 31] };
/** Where the two lines are compared (°C), and how near is near. */
export const ASKED = 18, NEAR = 0.1;
export const sixRows = SIX.degrees.map((degree) => [1, (degree - 10) / 10]);
/** The weights after so many steps from zero: the answer at 10 degrees, and how much 10 degrees more add. */
export function after(steps: number): number[] {
  const weights = [0, 0];
  for (let i = 0; i < steps; i++) step(sixRows, SIX.y, weights, 0.3);
  return weights;
}
export const answerAt = (degree: number, [middle, ten]: readonly number[]) => middle + (ten * (degree - 10)) / 10;
