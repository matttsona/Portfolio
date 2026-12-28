// The lesson's data, all made up and drawn from fixed seeds: a day of payments, two crowds of unequal density, a month of
// payments with a few frauds, a group of frauds all alike. And the isolation forest for many cases, a tree at a time. Pure (tests/unit/lesson-anomalie.test.ts).
import { cuts, distance, local, mean, neighbours, score, spread, type Row } from "./model.ts";
import month from "./data/month.json" with { type: "json" };
import race from "./data/race.json" with { type: "json" };

/** Numbers between 0 and 1, always the same for a seed: the generator of the lesson "Valutare un modello". */
export function draws(seed: number): () => number {
  let ticket = (seed * 48271) % 2147483647;
  const next = () => (ticket = (ticket * 48271) % 2147483647) / 2147483647;
  // (The first numbers of near seeds are near each other.)
  for (let i = 0; i < 10; i++) next();
  return next;
}
const bell = (random: () => number) => Math.sqrt(-2 * Math.log(1 - random())) * Math.cos(2 * Math.PI * random());
const rounded = (value: number, digits: number) => Number(value.toFixed(digits));

/** The hour and the euros of a payment in our café: breakfast in the morning, dinner in the evening. */
function payment(random: () => number, morning: boolean): Row {
  const hour = rounded((morning ? 8.5 : 20.5) + bell(random), 1);
  return [hour, morning ? rounded(Math.max(1.5, 5 + 1.6 * bell(random)), 1) : Math.round(Math.max(12, 50 + 12 * bell(random)))];
}
/** So many cases, no two the same: one that is already there is drawn again. */
function distinct(count: number, draw: (i: number) => Row): Row[] {
  const seen = new Set<string>(), rows: Row[] = [];
  while (rows.length < count) {
    const row = draw(rows.length);
    if (!seen.has(String(row))) rows.push(row);
    seen.add(String(row));
  }
  return rows;
}
const cafe = (seed: number, count: number, mornings: number) => {
  const random = draws(seed);
  return distinct(count, (i) => payment(random, i < mornings));
};
export const HOURS = 0, EUROS = 1;
/** A day at the café: forty breakfasts, thirty dinners. And dinner money at breakfast time. */
export const DAY = cafe(1, 70, 40);
export const ODD: Row = [8.2, 52];
export const WITH_ODD: Row[] = [...DAY, ODD];

/** Two crowds, one tight and one loose, thirty cases each; and A, just outside the tight one. */
export const CROWDS: Row[] = (() => {
  const random = draws(2);
  return [...distinct(60, (i) => {
    const [middle, wide] = i < 30 ? [2.5, 0.3] : [8, 1.3];
    return [rounded(middle + wide * bell(random), 2), rounded(5 + wide * bell(random), 2)];
  }), [2.5, 3.4]];
})();
export const A = 60;

/** A month: two thousand payments, and the last ten are frauds, at any hour and for any sum. */
export const PAYMENTS = 2000, FRAUDS = 10;
export const MONTH: Row[] = (() => {
  const random = draws(101);
  return distinct(PAYMENTS, (i) => (i < PAYMENTS - FRAUDS ? payment(random, random() < 4 / 7) : [rounded(6 + 17 * random(), 1), rounded(2 + 118 * random(), 1)]));
})();
export const fraud = (i: number) => i >= PAYMENTS - FRAUDS;

/** Two hundred ordinary payments, and a group of up to twenty that are all alike: big sums, early in the morning. */
export const WEEK = cafe(3, 200, 114), GANG_MOST = 20;
const GANG: Row[] = (() => {
  const random = draws(4);
  return distinct(GANG_MOST, () => [rounded(8 + 0.25 * bell(random), 2), rounded(60 + 1.5 * bell(random), 1)]);
})();
export const withGang = (size: number): Row[] => [...WEEK, ...GANG.slice(0, size)];

/** Each column from its mean, divided by its standard deviation: both taken from `known`. */
export function onScale(rows: readonly Row[], known: readonly Row[] = rows): Row[] {
  const columns = known[0].map((_, j) => known.map((row) => row[j])), middles = columns.map(mean), wide = columns.map(spread);
  return rows.map((row) => row.map((value, j) => (value - middles[j]) / (wide[j] || 1)));
}
/** How far from the middle, all the columns together. */
export const fromCentre = (rows: readonly Row[]) => onScale(rows).map((row) => Math.hypot(...row));

/** How far the k-th neighbour is, for each case. */
export const kth = (rows: Row[], k: number) => rows.map((_, i) => neighbours(rows, i, k)[k - 1].far);

/** The cuts that leave `who` alone, tree by tree. */
export const cutsOf = (rows: Row[], who: Row, trees: number) => Array.from({ length: trees }, (_, tree) => [...cuts(rows, who, draws(tree + 1))].length);

type Node = { left: number } | { column: number; cut: number; below: Node; above: Node };
export const DRAWN = 256, TREES = 100;
/** The mean number of cuts among so many cases: what is still to be done in a box where the tree has stopped. */
export const expected = (rows: number) => (rows < 2 ? 0 : -1 / Math.log2(score(1, rows)));
function grow(rows: readonly Row[], limit: number, random: () => number): Node {
  const open = rows.length > 1 && limit ? rows[0].map((_, j) => j).filter((j) => rows.some((row) => row[j] !== rows[0][j])) : [];
  if (!open.length) return { left: rows.length };
  const column = open[Math.floor(random() * open.length)];
  let low = Infinity, high = -Infinity;
  for (const row of rows) [low, high] = [Math.min(low, row[column]), Math.max(high, row[column])];
  const cut = low + random() * (high - low);
  return { column, cut, below: grow(rows.filter((row) => row[column] <= cut), limit - 1, random), above: grow(rows.filter((row) => row[column] > cut), limit - 1, random) };
}
/** The isolation forest as its authors set it: each tree sees 256 cases and stops after 8 cuts. After each tree, the sum of the cuts of every case. */
export function* forest(rows: readonly Row[], seed: number, trees = TREES, drawn = DRAWN): Generator<Float64Array> {
  const random = draws(seed), size = Math.min(drawn, rows.length), limit = Math.ceil(Math.log2(size)), sums = new Float64Array(rows.length);
  const rest = Array.from({ length: size + 1 }, (_, count) => expected(count)), places = rows.map((_, i) => i);
  for (let tree = 0; tree < trees; tree++) {
    for (let i = 0; i < size; i++) {
      const j = i + Math.floor(random() * (places.length - i));
      [places[i], places[j]] = [places[j], places[i]];
    }
    const root = grow(places.slice(0, size).map((i) => rows[i]), limit, random);
    rows.forEach((row, i) => {
      let node = root, cut = 0;
      while ("cut" in node) {
        node = row[node.column] > node.cut ? node.above : node.below;
        cut++;
      }
      sums[i] += cut + rest[node.left];
    });
    yield sums;
  }
}
export function forestScores(rows: readonly Row[], seed: number, trees = TREES, drawn = DRAWN): number[] {
  let last = new Float64Array(rows.length);
  for (const sums of forest(rows, seed, trees, drawn)) last = sums as Float64Array<ArrayBuffer>;
  return [...last].map((sum) => score(sum / trees, Math.min(drawn, rows.length)));
}
/** The places of the cases, from the oddest. */
export const ranking = (scores: readonly number[]) => scores.map((_, i) => i).sort((a, b) => scores[b] - scores[a] || a - b);

// By hand: ten payments, the last ones odd. More than 3 standard deviations from the mean, or more than 5 typical
// distances from the median, and the alarm goes off.
export const RULES = { mean: 3, median: 5 };
export const mixed = (usual: readonly number[], odd: number, many: number) => [...usual.slice(0, 10 - many), ...Array<number>(many).fill(odd)];

/** A new payment beside those of the day: how far from the mean in each column, how far the nearest payment is. */
const SCALED = onScale(DAY);
export function lookAt(row: Row): { apart: number[]; near: number } {
  const [here] = onScale([row], DAY);
  return { apart: here.map(Math.abs), near: Math.min(...SCALED.map((other) => distance(here, other))) };
}

/** An ordinary breakfast. */
export const ORDINARY: Row = DAY[14];
type Side = readonly [low: number, high: number];
export interface Walk {
  /** The box: from where to where by hour, and by euros. */
  sides: readonly Side[];
  /** The cuts so far, and how far each one goes across the box it cut. */
  lines: readonly { column: number; cut: number; across: Side }[];
  left: number;
}
/** The cuts of a tree around `who`, with the box they leave. */
export function* walk(who: Row, tree: number): Generator<Walk> {
  let now: Walk = { sides: [[-Infinity, Infinity], [-Infinity, Infinity]], lines: [], left: WITH_ODD.length };
  yield now;
  for (const { column, cut, box } of cuts(WITH_ODD, who, draws(tree))) {
    const [low, high] = now.sides[column], side: Side = who[column] > cut ? [cut, high] : [low, cut];
    now = { sides: now.sides.map((old, j) => (j === column ? side : old)), lines: [...now.lines, { column, cut, across: now.sides[1 - column] }], left: box.length };
    yield now;
  }
}
const kept = new Map<Row, number>();
/** The mean cuts over a hundred trees. */
export function meanCuts(who: Row): number {
  if (!kept.has(who)) kept.set(who, mean(cutsOf(WITH_ODD, who, TREES)));
  return kept.get(who)!;
}

/** The payments of the month from the oddest, as the forest of seed 1 puts them: the first ones, worked out beforehand (a phone would stop for it). */
export const ODDEST: readonly number[] = month.oddest;
/** What comes of so many alarms. */
export function alarmsAt(alarms: number) {
  const caught = ODDEST.slice(0, alarms).filter(fraud).length, honest = alarms - caught;
  return { caught, honest, precision: caught / alarms, recall: caught / FRAUDS, accuracy: (PAYMENTS - honest - (FRAUDS - caught)) / PAYMENTS };
}

export const METHODS = ["column", "centre", "kth", "local", "forest"] as const;
type Name = "glass" | "wine" | "letters" | "molecules" | "waves" | "trees" | "scans" | "blocks" | "satellite" | "pen" | "shuttle";
export interface Table {
  id: Name;
  rows: number;
  columns: number;
  odd: number;
  found: Record<(typeof METHODS)[number], number[]>;
}
export const TABLES = race.tables as Table[];
/** How many cases are checked at a depth: a tenth of the anomalies at each step. */
export const checkedAt = ({ odd }: Table, depth: number) => Math.max(1, Math.round((odd * depth) / 10));

const orders = new Map<string, number[]>();
/** The two hundred payments and the group, from the oddest. The forest does not look at the neighbours. */
export function gangOrder(method: string, size: number, k: number): number[] {
  const name = `${method} ${size} ${method === "forest" ? "" : k}`;
  if (!orders.has(name)) {
    const rows = withGang(size), scaled = onScale(rows);
    orders.set(name, ranking(method === "forest" ? forestScores(rows, 1) : method === "kth" ? kth(scaled, k) : local(scaled, k)));
  }
  return orders.get(name)!;
}
