// DBSCAN on points of the plane, without the steps in between; and HDBSCAN, which tries every radius at once. Pure.
import { dbscan } from "./model.ts";

export interface Point {
  x: number;
  y: number;
}
const distance = (p: Point, q: Point) => Math.hypot(p.x - q.x, p.y - q.y);
export const nearOf = (points: readonly Point[], radius: number) => points.map((p) => points.flatMap((q, j) => (distance(p, q) <= radius ? [j] : [])));

/** The group of each point, -1 for the ones left alone, and which points have enough company around them. */
export function groupsOf(points: readonly Point[], radius: number, least: number): { groups: number[]; core: boolean[] } {
  const near = nearOf(points, radius), run = dbscan(near, least);
  let step = run.next();
  while (!step.done) step = run.next();
  return { groups: step.value, core: near.map(({ length }) => length >= least) };
}
/** From each point to the last of its `least` nearest, itself among them: how large a radius it needs. */
export const reach = (points: readonly Point[], least: number) => points.map((p) => points.map((q) => distance(p, q)).sort((a, b) => a - b)[least - 1]);

/** A piece of the tree that has `least` points or more: `birth` and `death` are radii, seen from the largest down. */
export interface Branch {
  parent: number;
  birth: number;
  stability: number;
  chosen: boolean;
  points: number[];
}
/**
 * HDBSCAN (Campello, Moulavi, Sander, 2013). The tree of joins of DBSCAN at every radius; a branch that loses fewer
 * than `least` points is still the same group. Of all the groups met on the way, those that last longest are kept.
 */
export function hdbscan(points: readonly Point[], least: number): { groups: number[]; branches: Branch[] } {
  const n = points.length, core = reach(points, least);
  const far = (i: number, j: number) => Math.max(core[i], core[j], distance(points[i], points[j]));
  // The shortest tree through all the points (Prim), its branches from the shortest.
  const best = points.map((_, j) => ({ from: 0, d: j ? far(0, j) : 0 })), inside = new Set([0]), edges: { i: number; j: number; d: number }[] = [];
  while (inside.size < n) {
    let next = -1;
    for (let j = 0; j < n; j++) if (!inside.has(j) && (next < 0 || best[j].d < best[next].d)) next = j;
    edges.push({ i: best[next].from, j: next, d: best[next].d });
    inside.add(next);
    for (let j = 0; j < n; j++) if (!inside.has(j) && far(next, j) < best[j].d) best[j] = { from: next, d: far(next, j) };
  }
  edges.sort((a, b) => a.d - b.d);
  // Joined from the bottom.
  interface Node { points: number[]; d: number; halves?: [Node, Node] }
  const own: Node[] = points.map((_, i) => ({ points: [i], d: 0 }));
  let root = own[0];
  for (const { i, j, d } of edges) {
    const a = own[i], b = own[j];
    root = { points: [...a.points, ...b.points], d, halves: [a, b] };
    for (const p of root.points) own[p] = root;
  }
  // Read from the top: 1 / radius says how crowded the points are.
  const branches: Branch[] = [{ parent: -1, birth: Infinity, stability: 0, chosen: false, points: [] }], work: { node: Node; branch: number }[] = [{ node: root, branch: 0 }];
  const leave = (branch: number, points: number[], d: number) => (branches[branch].stability += points.length * (1 / d - 1 / branches[branch].birth));
  while (work.length) {
    const { node, branch } = work.pop()!;
    if (!node.halves) continue;
    const large = node.halves.filter(({ points }) => points.length >= least);
    if (large.length === 2) {
      leave(branch, node.points, node.d);
      for (const half of node.halves) work.push({ node: half, branch: branches.push({ parent: branch, birth: node.d, stability: 0, chosen: false, points: half.points }) - 1 });
    } else {
      for (const half of node.halves) if (!large.includes(half)) leave(branch, half.points, node.d);
      if (large.length) work.push({ node: large[0], branch });
    }
  }
  // A group is kept if it is worth more than the groups inside it, put together.
  const worth = branches.map(({ stability }) => stability);
  for (let b = branches.length - 1; b > 0; b--) {
    const inner = branches.flatMap(({ parent }, i) => (parent === b ? [i] : [])), sum = inner.reduce((total, i) => total + worth[i], 0);
    if (inner.length && sum > branches[b].stability) worth[b] = sum;
    else branches[b].chosen = true;
  }
  const groups = points.map(() => -1);
  let count = 0;
  branches.forEach((branch, b) => {
    for (let up = branch.parent; up > 0; up = branches[up].parent) if (branches[up].chosen) branch.chosen = false;
    if (b && branch.chosen) {
      for (const p of branch.points) groups[p] = count;
      count++;
    }
  });
  return { groups, branches };
}
