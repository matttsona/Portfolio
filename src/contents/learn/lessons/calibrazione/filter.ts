// The filter of the lesson "Naive Bayes" on 5087 real messages: 1696 to learn, 1696 to correct its probabilities, 1695
// to judge. Here are its totals (natural logarithm) on the last two groups.
import file from "./data/totals.json" with { type: "json" };
import { climb, platt, probability, stairs, type Row, type Rule } from "./model.ts";

const rowsOf = ({ good, spam }: { good: number[]; spam: number[] }): Row[] => [good, spam].flatMap((totals, y) => totals.map((total) => ({ total: total / 100, y })));
export const LEARNT = 1696, correct = rowsOf(file.correct), test = rowsOf(file.test);

export const fitted = platt(correct), steps = stairs(correct);
export type Version = "raw" | "platt" | "stairs";
export const VERSIONS: Record<Version, Rule> = {
  raw: (total) => probability(total, 1, 0),
  platt: (total) => probability(total, fitted.a, fitted.b),
  stairs: climb(steps),
};

/** How sure the filter is of its answer, whichever it is. */
export const DRAWERS = [[0.5, 0.8], [0.8, 0.95], [0.95, 0.99], [0.99, 1]] as const;
export const sure = (p: number) => Math.max(p, 1 - p);
export const drawer = (rows: readonly Row[], rule: Rule, d: number) => rows.filter(({ total }) => sure(rule(total)) >= DRAWERS[d][0] && (sure(rule(total)) < DRAWERS[d][1] || d === DRAWERS.length - 1));

/** The messages with a similar total, together: which share of them is spam. */
const EDGES = [-Infinity, -12, -9, -7, -5, -3, -1, 1, 3, 6, 10, Infinity];
export const groups = EDGES.slice(0, -1).map((from, i) => {
  const rows = correct.filter(({ total }) => total >= from && total < EDGES[i + 1]), spam = rows.filter(({ y }) => y).length;
  return { count: rows.length, spam, total: rows.reduce((sum, { total }) => sum + total, 0) / rows.length, share: spam / rows.length };
});
