// The scores of the four methods: against the groups the points were made in, and with the silhouette, which does not
// know them. Pure.
import { adjusted } from "./model.ts";
import { GROUPS, METHODS, type Method } from "./runs.ts";
import { SHAPES, type Point, type Shape } from "./shapes.ts";

/** -1 for the ones left alone: the scores take them for one more group. */
export const groupsOf = (set: keyof typeof GROUPS, method: Method) => [...GROUPS[set][method]].map((g) => (g === "-" ? -1 : Number(g)));

/** The mean silhouette (Rousseeuw, 1987), as in the lesson on k-means. */
export function silhouette(points: readonly Point[], groups: readonly number[]): number {
  const names = [...new Set(groups)], sizes = names.map((name) => groups.filter((g) => g === name).length);
  let total = 0;
  points.forEach((p, i) => {
    const sums = names.map(() => 0), own = names.indexOf(groups[i]);
    points.forEach((q, j) => (sums[names.indexOf(groups[j])] += Math.hypot(p.x - q.x, p.y - q.y)));
    if (sizes[own] === 1) return;
    const inside = sums[own] / (sizes[own] - 1), outside = Math.min(...sums.map((sum, g) => (g === own ? Infinity : sum / sizes[g])));
    total += (outside - inside) / Math.max(inside, outside);
  });
  return total / points.length;
}

export interface Row {
  method: Method;
  groups: number[];
  score: number;
  silhouette: number;
}
const kept = new Map<string, { rows: Row[]; truth: number }>();
/** What each method did on a shape; `truth`: the silhouette of the groups the points were made in. */
export function look(name: string): { rows: Row[]; truth: number } {
  const shape = name as Shape, { points, made } = SHAPES[shape];
  if (!kept.has(shape)) kept.set(shape, {
    truth: new Set(made).size > 1 ? silhouette(points, made) : 0,
    rows: METHODS.map((method) => {
      const groups = groupsOf(shape, method);
      return { method, groups, score: adjusted(made, groups), silhouette: silhouette(points, groups) };
    }),
  });
  return kept.get(shape)!;
}
/** Two decimals, and no minus before a zero. */
export const two = (value: number) => Number(value.toFixed(2)) + 0;
