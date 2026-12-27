// Where to divide the days (or any rows) when the answer is a number: the question a tree for numbers asks at each node.
// Pure (tests/unit/lesson-boosting.test.ts).

/** A row as the algorithm sees it: x, its columns; y, the number to predict. */
export interface Row {
  x: number[];
  y: number;
}
/** Two sums closer than this are the same: only the last bits of a double differ. */
export const TINY = 1e-9;
export interface Cut {
  k: number;
  t: number;
  /** How much of the sum of squares goes. */
  gain: number;
}
/**
 * The question that leaves the lowest sum of squares when each side answers its own mean. The points tried are those
 * halfway between neighbouring values, as in the lessons on trees; here in one pass over the days put in order, instead
 * of one for each point. `columns`: those it may ask about, all of them if left out.
 */
export function bestCut(days: readonly Row[], values: readonly number[], columns: readonly number[] = days[0].x.map((_, k) => k)): Cut | undefined {
  const n = days.length, total = values.reduce((sum, value) => sum + value, 0), whole = (total * total) / n;
  let best: Cut | undefined;
  for (const k of columns) {
    const order = Array.from({ length: n }, (_, i) => i).sort((a, b) => days[a].x[k] - days[b].x[k]);
    let left = 0;
    for (let i = 1; i < n; i++) {
      left += values[order[i - 1]];
      const before = days[order[i - 1]].x[k], after = days[order[i]].x[k];
      if (before === after) continue;
      const gain = (left * left) / i + (total - left) ** 2 / (n - i) - whole;
      if (gain > (best?.gain ?? 0) + TINY) best = { k, t: (before + after) / 2, gain };
    }
  }
  return best;
}
