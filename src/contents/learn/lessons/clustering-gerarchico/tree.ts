// What a demo needs from the tree: a faster way up for hundreds of points, the groups left by a cut, and where each
// join stands in the drawing. Pure.
import { type Join, type Link as Plain } from "./model.ts";

/** Ward's way needs the points, or squared distances put together as in `update`: it has no place in `gap`. */
export type Link = Plain | "ward";

export interface Point {
  x: number;
  y: number;
}
export const distance = (p: Point, q: Point) => Math.hypot(p.x - q.x, p.y - q.y);
export const table = (points: readonly Point[]) => points.map((p) => points.map((q) => distance(p, q)));

/** The distance from a joined group to another, from those of its two halves (Lance and Williams, 1967). */
function update(link: Link, da: number, db: number, d: number, na: number, nb: number, n: number): number {
  if (link === "nearest") return Math.min(da, db);
  if (link === "farthest") return Math.max(da, db);
  if (link === "average") return (na * da + nb * db) / (na + nb);
  return Math.sqrt(((na + n) * da ** 2 + (nb + n) * db ** 2 - n * d ** 2) / (na + nb + n));
}
/** The same joins as `climb`, and Ward's too, keeping the distances between groups instead of making them again. */
export function climbFast(far: readonly (readonly number[])[], link: Link): Join[] {
  const gaps = far.map((row) => [...row]), groups = new Map(far.map((_, i) => [i, [i]] as [number, number[]])), joins: Join[] = [];
  const near = far.map(() => -1);
  // (In order of age, so that ties fall as in `climb`: a joined group is the youngest.)
  const age = far.map((_, i) => i);
  const before = (i: number, j: number) => age[i] < age[j];
  function look(i: number) {
    near[i] = -1;
    for (const j of groups.keys()) if (before(i, j) && (near[i] < 0 || gaps[i][j] < gaps[i][near[i]] || (gaps[i][j] === gaps[i][near[i]] && before(j, near[i])))) near[i] = j;
  }
  for (const i of groups.keys()) look(i);
  while (groups.size > 1) {
    let i = -1;
    for (const g of groups.keys()) if (near[g] >= 0 && (i < 0 || gaps[g][near[g]] < gaps[i][near[i]] || (gaps[g][near[g]] === gaps[i][near[i]] && before(g, i)))) i = g;
    const j = near[i], height = gaps[i][j], a = groups.get(i)!, b = groups.get(j)!;
    joins.push({ a, b, height });
    groups.delete(j);
    for (const [g, own] of groups) if (g !== i) gaps[i][g] = gaps[g][i] = update(link, gaps[i][g], gaps[j][g], height, a.length, b.length, own.length);
    groups.delete(i);
    groups.set(i, [...a, ...b]);
    age[i] = far.length + joins.length;
    near[i] = -1;
    for (const g of groups.keys()) if (g !== i && (near[g] === i || near[g] === j || near[g] < 0 || gaps[g][i] < gaps[g][near[g]])) look(g);
  }
  return joins;
}

/** The groups left after the first joins, each point with the number of its own: 0 for the largest. */
export function cut(joins: readonly Join[], left: number): number[] {
  const n = joins.length + 1, groups = Array.from({ length: n }, (_, i) => i);
  for (const { a, b } of joins.slice(0, n - left)) for (const i of b) groups[i] = groups[a[0]];
  const sizes = new Map<number, number>();
  for (const g of groups) sizes.set(g, (sizes.get(g) ?? 0) + 1);
  const order = [...sizes].sort((p, q) => q[1] - p[1] || p[0] - q[0]).map(([g]) => g);
  return groups.map((g) => order.indexOf(g));
}
/** How many groups are left by a cut at this height. */
export const leftAt = (joins: readonly Join[], height: number) => 1 + joins.filter((join) => join.height > height).length;

/** The points from left to right so that no two branches cross, and each join as a bracket over its two halves. */
export function brackets(joins: readonly Join[]) {
  const last = joins.at(-1), order = last ? orderOf(joins) : [0];
  const place = new Map(order.map((i, at) => [i, { x: at + 1, y: 0 }]));
  const drawn = joins.map(({ a, b, height }) => {
    const [p, q] = [place.get(a[0])!, place.get(b[0])!].sort((u, v) => u.x - v.x);
    const top = { x: (p.x + q.x) / 2, y: height };
    for (const i of [...a, ...b]) place.set(i, top);
    return { left: p, right: q, height, size: a.length + b.length };
  });
  return { order, drawn };
}
function orderOf(joins: readonly Join[]): number[] {
  const own = new Map<number, number[]>();
  const get = (i: number) => own.get(i) ?? [i];
  for (const { a, b } of joins) {
    const pair = [get(a[0]), get(b[0])].sort((u, v) => Math.min(...u) - Math.min(...v)).flat();
    for (const i of pair) own.set(i, pair);
  }
  return own.get(0)!;
}
