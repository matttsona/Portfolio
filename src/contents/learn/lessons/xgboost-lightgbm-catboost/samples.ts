// The flats of the lesson, and what its demos compute on them. Pure: the demos draw it, the unit test checks the texts with it.
import flats from "./data/flats.json" with { type: "json" };
import { generator, type Growth, growing, type Learning, learning, leavesOf, type Node, type Parts, prepare, type Progress, shuffled, type Writing, written } from "./grow.ts";
import { answerOf, bestCut, codeOf, codesBefore, fill } from "./model.ts";

/** Twelve flats in Dallas: square metres and rent, rounded, in hundreds of dollars a month. */
export const TWELVE = { m2: [42, 47, 51, 57, 60, 69, 73, 74, 82, 90, 106, 117], rent: [6, 7, 9, 8, 12, 12, 13, 14, 11, 12, 20, 20] };
export const MEAN = TWELVE.rent.reduce((sum, rent) => sum + rent, 0) / 12;
export const RESIDUALS = TWELVE.rent.map((rent) => rent - MEAN);
/** In how many intervals with as many flats each. */
export const GROUPS = [2, 3, 4, 6, 12] as const;
/** The twelve in so many intervals: the sums of each, the cuts between them (m²) and the best. */
export function grouped(groups: number) {
  const each = 12 / groups, interval = TWELVE.m2.map((_, i) => Math.floor(i / each)), bins = { sum: Array<number>(groups + 1).fill(0), count: Array<number>(groups + 1).fill(0) };
  fill(bins, TWELVE.m2.map((_, i) => i), interval, RESIDUALS, RESIDUALS.map(() => 1));
  const at = (from: number) => (TWELVE.m2[from * each - 1] + TWELVE.m2[from * each]) / 2, best = bestCut(bins, 0);
  return { ...bins, cuts: Array.from({ length: groups - 1 }, (_, i) => at(i + 1)), best, cut: at(best.from) };
}
/** The two leaves of the best cut, under 98 m² or more: flats, and their residuals added up. */
export const LEAVES = [{ count: 10, sum: -16 }, { count: 2, sum: 16 }];

/** Six flats in the order they come: city, and rent in hundreds of dollars. The mean is that of the 2000 flats, rounded. */
export const COMING = { city: [0, 1, 0, 2, 0, 0], rent: [11, 30, 14, 6, 9, 12], names: ["Dallas", "Brooklyn", "Topeka"], mean: 14 };
export function codesOf(how: "all" | "before"): number[] {
  const { city, rent, mean } = COMING, rows = city.map((_, i) => i);
  return how === "before" ? codesBefore(city, rent, rows, mean) : city.map(codeOf(city, rent, rows, mean));
}

const table = flats.rows as (number | null)[][], RENT = 10, CITY = 9;
export const FLATS = table.length;
const rents = Float64Array.from(table, (row) => row[RENT]!), column = (k: number) => Float64Array.from(table, (row) => row[k] ?? NaN), everyone = table.map((_, i) => i);

/** The columns the trees of the demo ask about; the last two are names, written with the rows before. */
export const ASKED = ["m2", "bedrooms", "bathrooms", "state", "city"] as const;
export interface Grown {
  /** The leaves after each step, the first with the root alone; and which node was made at which step. */
  root: Node;
  born: Map<Node, number>;
  steps: number;
  /** The question of a node: its column, and from which value on one goes right. */
  question(node: Node): { column: (typeof ASKED)[number]; from: number };
  /** RMSE in dollars at each step, with the answers of the leaves there are. */
  errors: number[];
}
/** One tree of eight leaves at most, on the distances from the mean rent. */
export function grown(growth: Growth): Grown {
  const mean = rents.reduce((sum, rent) => sum + rent, 0) / FLATS, residuals = rents.map((rent) => rent - mean), weight = new Float64Array(FLATS).fill(1);
  const places = [0, 1, 2, 8, CITY], columns = places.map((k) => (k < 6 ? column(k) : written(column(k), rents, everyone, "before", generator(1))));
  const ready = prepare({ columns, y: rents }, everyone, 255), born = new Map<Node, number>(), errors: number[] = [];
  const start = residuals.reduce((sum, r) => sum + r * r, 0);
  let root!: Node, steps = 0;
  for (const now of growing(ready, { residuals, weight }, everyone, { growth, leaves: 8, price: 1 })) {
    root = now.root;
    for (const node of now.made) born.set(node, steps);
    const left = leavesOf(root).reduce((all, { sum, count }) => {
      const answer = answerOf(sum, count, 1);
      return all + answer * answer * count - 2 * answer * sum;
    }, start);
    errors.push(Math.sqrt(left / FLATS));
    steps++;
  }
  return { root, born, steps, errors, question: ({ k, cut }) => ({ column: ASKED[k!], from: ready.edges[k!][cut!.from - 1] }) };
}

/** What the program learns with in the demo of the leak: small trees, a hundred and fifty of them, no stop. */
export const LEAK: Learning = { share: 0.1, trees: 150, patience: 150, most: 255, price: 1, leaves: 8, growth: "level" };
const order = shuffled(everyone, generator(1));
export const PARTS: Parts = { training: order.slice(0, 1200), aside: order.slice(1200, 1600), fresh: order.slice(1600) };
/** `dealt`: the cities are dealt again at random, so that a name says nothing. The other names are always written with the rows before. */
export function leaking(how: Writing, dealt: boolean): Generator<Progress> {
  const columns = Array.from({ length: RENT }, (_, k) => {
    if (k < 6) return column(k);
    const names = k === CITY && dealt ? shuffled(column(k), generator(5)) : column(k);
    return written(names, rents, PARTS.training, k === CITY ? how : "before", generator(1));
  });
  return learning({ columns, y: rents }, PARTS, LEAK);
}
