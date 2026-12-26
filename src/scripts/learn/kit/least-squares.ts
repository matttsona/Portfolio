// The straight line of the lessons, with any number of columns: worked out exactly. Pure (tests/unit/lesson-boosting.test.ts).
import type { Row } from "./trees/cut.ts";

/** Least squares with any number of columns: an intercept, then a slope for each (the normal equations, by elimination). */
export function fitLine(days: readonly Row[]): number[] {
  const rows = days.map(({ x }) => [1, ...x]), size = rows[0].length;
  const table = Array.from({ length: size }, (_, i) => [
    ...Array.from({ length: size }, (_, j) => rows.reduce((sum, row) => sum + row[i] * row[j], 0)),
    rows.reduce((sum, row, n) => sum + row[i] * days[n].y, 0),
  ]);
  for (let i = 0; i < size; i++) {
    const pivot = table.slice(i).reduce((best, row, j) => (Math.abs(row[i]) > Math.abs(table[best][i]) ? i + j : best), i);
    [table[i], table[pivot]] = [table[pivot], table[i]];
    for (let j = 0; j < size; j++) {
      if (j === i) continue;
      const factor = table[j][i] / table[i][i];
      for (let k = i; k <= size; k++) table[j][k] -= factor * table[i][k];
    }
  }
  return table.map((row, i) => row[size] / row[i]);
}
export const onLine = ([start, ...slopes]: readonly number[], x: readonly number[]): number => slopes.reduce((sum, slope, k) => sum + slope * x[k], start);
