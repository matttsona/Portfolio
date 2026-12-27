// The whole program of the measures: columns put in intervals once, trees grown in one of three ways, a share of each tree
// added, a stop on the rows kept aside. Every idea of the lesson is a setting, so that one alone can be changed.
import { answerOf, bestCut, type Bins, codeOf, codesBefore, codesWithoutMine, type Cut, fill, score, total } from "./model.ts";

/** Numbers from 0 to 1, always the same for the same seed (mulberry32). */
export function generator(seed: number): () => number {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 2 ** 32;
  };
}
export function shuffled(rows: ArrayLike<number>, random: () => number): number[] {
  const order = Array.from(rows);
  for (let i = order.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [order[i], order[j]] = [order[j], order[i]];
  }
  return order;
}

/** A column: numbers, NaN where there is none. `y`: what is to be predicted. */
export interface Data {
  columns: ArrayLike<number>[];
  y: ArrayLike<number>;
}
/** The columns in intervals. Interval b of a column holds the values from edges[b − 1] up to edges[b], that one left out; after the last, the rows without a value. */
export interface Ready {
  edges: number[][];
  intervals: Uint16Array[];
}
/** Cuts between different values, halfway: all of them, or `most` intervals with about as many rows each. */
export function edgesOf(column: ArrayLike<number>, rows: ArrayLike<number>, most: number): number[] {
  const values: number[] = [];
  for (let i = 0; i < rows.length; i++) if (!Number.isNaN(column[rows[i]])) values.push(column[rows[i]]);
  const sorted = Float64Array.from(values).sort(), places: number[] = [];
  for (let i = 1; i < sorted.length; i++) if (sorted[i] > sorted[i - 1]) places.push(i);
  if (places.length < most) return places.map((i) => (sorted[i - 1] + sorted[i]) / 2);
  const edges: number[] = [];
  for (let b = 1, p = 0; b < most; b++) {
    // (The first change of value at or after the wanted rank.)
    while (p < places.length && places[p] < (b * sorted.length) / most) p++;
    if (p === places.length) break;
    const edge = (sorted[places[p] - 1] + sorted[places[p]]) / 2;
    if (edge !== edges.at(-1)) edges.push(edge);
  }
  return edges;
}
export function intervalOf(value: number, edges: readonly number[]): number {
  if (Number.isNaN(value)) return edges.length + 1;
  let low = 0, high = edges.length;
  while (low < high) {
    const middle = (low + high) >> 1;
    if (edges[middle] <= value) low = middle + 1;
    else high = middle;
  }
  return low;
}
export function prepare({ columns }: Data, rows: ArrayLike<number>, most: number): Ready {
  const edges = columns.map((column) => edgesOf(column, rows, most));
  return { edges, intervals: columns.map((column, k) => Uint16Array.from(column as ArrayLike<number>, (value) => intervalOf(value, edges[k]))) };
}

/** Level by level; from the leaf that gains most; one question for the whole level. */
export type Growth = "level" | "leaf" | "same";
export interface Node {
  sum: number;
  count: number;
  rows: ArrayLike<number>;
  depth: number;
  /** The question, if it has one: is column k in interval `from` or after? */
  k?: number;
  cut?: Cut;
  left?: Node;
  right?: Node;
}
const binsOf = (node: Node, { edges, intervals }: Ready, { residuals, weight }: Slopes): Bins[] => intervals.map((interval, k) => {
  const bins = { sum: new Float64Array(edges[k].length + 2), count: new Float64Array(edges[k].length + 2) };
  fill(bins, node.rows, interval, residuals, weight);
  return bins;
});
/** What a tree learns: the residuals, and how much each row counts (1, unless only some rows are used). */
export interface Slopes {
  residuals: ArrayLike<number>;
  weight: ArrayLike<number>;
}
interface Asked {
  k: number;
  cut: Cut;
}
/** Two columns can ask the same thing with other words. The first wins: not the one that a last digit favours. */
const beats = (gain: number, best?: Asked) => gain > (best ? best.cut.gain * (1 + 1e-9) : 1e-9);
function bestOf(columns: Bins[], price: number): Asked | undefined {
  let best: Asked | undefined;
  columns.forEach((bins, k) => {
    const cut = bestCut(bins, price);
    if (beats(cut.gain, best)) best = { k, cut };
  });
  return best;
}
/** The question that gains most when every leaf of the level must ask it. */
function bestTogether(leaves: Bins[][], price: number): Asked | undefined {
  let best: Asked | undefined;
  leaves[0].forEach((_, k) => {
    const last = leaves[0][k].sum.length - 1, gains = [new Float64Array(last + 1), new Float64Array(last + 1)];
    for (const columns of leaves) {
      const { sum, count } = columns[k], all = total(sum), rows = total(count), before = score(all, rows, price);
      let left = 0, seen = 0;
      for (let from = 1; from <= last; from++) {
        left += sum[from - 1];
        seen += count[from - 1];
        for (const side of [0, 1]) {
          const s = side ? left : left + sum[last], n = side ? seen : seen + count[last];
          if (n && n < rows) gains[side][from] += score(s, n, price) + score(all - s, rows - n, price) - before;
        }
      }
    }
    for (let from = 1; from <= last; from++) for (const side of [0, 1]) {
      const gain = gains[side][from];
      if (beats(gain, best)) best = { k, cut: { from, missing: side ? "right" : "left", gain } };
    }
  });
  return best;
}
export const goesRight = (interval: number, last: number, { from, missing }: Cut) => (interval === last ? missing === "right" : interval >= from);
const nodeOf = (rows: ArrayLike<number>, depth: number, { residuals, weight }: Slopes): Node => {
  let sum = 0, count = 0;
  for (let i = 0; i < rows.length; i++) {
    sum += weight[rows[i]] * residuals[rows[i]];
    count += weight[rows[i]];
  }
  return { rows, depth, sum, count };
};
function split(node: Node, { k, cut }: Asked, { edges, intervals }: Ready, slopes: Slopes): Node[] {
  const sides: number[][] = [[], []], last = edges[k].length + 1;
  for (let i = 0; i < node.rows.length; i++) sides[goesRight(intervals[k][node.rows[i]], last, cut) ? 1 : 0].push(node.rows[i]);
  const [left, right] = sides.map((rows) => nodeOf(rows, node.depth + 1, slopes));
  return Object.assign(node, { k, cut, left, right }) && [left, right];
}

export interface Settings {
  growth: Growth;
  /** At most so many leaves for each tree: a power of two. */
  leaves: number;
  price: number;
}
/** One tree. After every question it says which leaves it has, and which were just made. */
export function* growing(ready: Ready, slopes: Slopes, rows: ArrayLike<number>, { growth, leaves, price }: Settings): Generator<{ root: Node; made: Node[] }> {
  const root = nodeOf(rows, 0, slopes);
  yield { root, made: [root] };
  const ask = (node: Node) => ({ node, asked: bestOf(binsOf(node, ready, slopes), price) });
  if (growth === "leaf") {
    let open = [ask(root)];
    for (let grown = 1; grown < leaves; grown++) {
      const next = open.filter(({ asked }) => asked).sort((a, b) => b.asked!.cut.gain - a.asked!.cut.gain)[0];
      if (!next) return;
      const made = split(next.node, next.asked!, ready, slopes);
      open = [...open.filter((one) => one !== next), ...(grown + 1 < leaves ? made.map(ask) : [])];
      yield { root, made };
    }
    return;
  }
  let level = [root];
  for (let depth = 0; depth < Math.log2(leaves); depth++) {
    const made: Node[] = [];
    if (growth === "same") {
      const asked = bestTogether(level.map((node) => binsOf(node, ready, slopes)), price);
      if (!asked) return;
      for (const node of level) made.push(...split(node, asked, ready, slopes));
      yield { root, made };
    } else for (const node of level) {
      const { asked } = ask(node);
      if (!asked) continue;
      const pair = split(node, asked, ready, slopes);
      made.push(...pair);
      yield { root, made: pair };
    }
    level = made;
  }
}
export function leavesOf(node: Node): Node[] {
  return node.left ? [...leavesOf(node.left), ...leavesOf(node.right!)] : [node];
}

/** How a column of names becomes one of numbers: a row's own answer in it, all but its own, only those of the rows before. */
export type Writing = "all" | "others" | "before";
/** The numbers for every row: `rows` are the ones to learn from, the others are written as if never seen. */
export function written(names: ArrayLike<number>, y: ArrayLike<number>, rows: ArrayLike<number>, how: Writing, random: () => number): Float64Array {
  const mean = Array.from(rows).reduce((sum, row) => sum + y[row], 0) / rows.length, code = codeOf(names, y, rows, mean), codes = Float64Array.from(names, code);
  if (how === "all") return codes;
  const own = how === "others" ? codesWithoutMine(names, y, rows, mean) : codesBefore(names as number[], y as number[], shuffled(rows, random), mean);
  for (let i = 0; i < rows.length; i++) codes[rows[i]] = own[rows[i]];
  return codes;
}

/**
 * Fewer rows for a tree: the `top` part with the largest residuals, and `other` of the rest by chance, each of which
 * counts for the ones left out. With `top` 0 all are drawn by chance.
 */
export interface Sample {
  top: number;
  other: number;
}
export function sampled(rows: ArrayLike<number>, residuals: ArrayLike<number>, { top, other }: Sample, random: () => number): { rows: number[]; weight: Float64Array } {
  const order = Array.from(rows).sort((a, b) => Math.abs(residuals[b]) - Math.abs(residuals[a])), large = Math.round(top * order.length), few = Math.round(other * order.length);
  const drawn = shuffled(order.slice(large), random).slice(0, few), weight = new Float64Array(residuals.length).fill(1);
  for (const row of drawn) weight[row] = (order.length - large) / few;
  return { rows: [...order.slice(0, large), ...drawn], weight };
}

export interface Learning extends Settings {
  sample?: Sample;
  /** The part of each tree that is added. */
  share: number;
  trees: number;
  /** Trees to wait for without a new lowest error on the rows kept aside. */
  patience: number;
  most: number;
}
const rmse = (y: ArrayLike<number>, answers: ArrayLike<number>, rows: ArrayLike<number>) => {
  let sum = 0;
  for (let i = 0; i < rows.length; i++) sum += (y[rows[i]] - answers[rows[i]]) ** 2;
  return Math.sqrt(sum / rows.length);
};
export interface Progress {
  trees: number;
  /** RMSE on the rows to learn from, on those kept aside, and on the last ones. */
  seen: number;
  aside: number;
  fresh: number;
}
export interface Parts {
  training: ArrayLike<number>;
  aside: ArrayLike<number>;
  fresh: ArrayLike<number>;
}
/** Tree after tree. Every row goes down every tree, so the errors on all the parts are known at each. */
export function* learning(data: Data, { training, aside, fresh }: Parts, { share, trees, most, patience, sample, ...settings }: Learning): Generator<Progress> {
  const ready = prepare(data, training, most), { y } = data, n = y.length, mean = Array.from(training).reduce((sum, row) => sum + y[row], 0) / training.length;
  const answers = new Float64Array(n).fill(mean), residuals = new Float64Array(n), ones = new Float64Array(n).fill(1), random = generator(1);
  const now = (trees: number): Progress => ({ trees, seen: rmse(y, answers, training), aside: rmse(y, answers, aside), fresh: rmse(y, answers, fresh) });
  let best = now(0);
  yield best;
  for (let t = 1; t <= trees; t++) {
    for (let i = 0; i < training.length; i++) residuals[training[i]] = y[training[i]] - answers[training[i]];
    const { rows, weight } = sample ? sampled(training, residuals, sample, random) : { rows: training, weight: ones };
    let root: Node;
    for (const step of growing(ready, { residuals, weight }, rows, settings)) root = step.root;
    for (let row = 0; row < n; row++) {
      let node = root!;
      while (node.left) node = goesRight(ready.intervals[node.k!][row], ready.edges[node.k!].length + 1, node.cut!) ? node.right! : node.left;
      answers[row] += share * answerOf(node.sum, node.count, settings.price);
    }
    const step = now(t);
    yield step;
    if (step.aside < best.aside) best = step;
    else if (t - best.trees >= patience) return;
  }
}
/** The moment kept: the lowest error on the rows aside. */
export function learned(data: Data, parts: Parts, settings: Learning): Progress & { last: Progress } {
  let best: Progress | undefined, last!: Progress;
  for (last of learning(data, parts, settings)) if (!best || last.aside < best.aside) best = last;
  return { ...best!, last };
}
