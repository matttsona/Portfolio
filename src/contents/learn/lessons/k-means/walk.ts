// The algorithm in the steps the demos show. The same functions as in the code of the lesson; only the stops differ.
// Pure (tests/unit/lesson-kmeans.test.ts).
import { centreOf, kMeans, nearest, squared, total, type Point } from "./model.ts";

export interface Round {
  /** start: the centres alone. assign: each point to its centre. move: each centre to its mean. end: nothing changed. */
  kind: "start" | "assign" | "move" | "end";
  round: number;
  groups: number[];
  centres: Point[];
  total: number;
  /** The points that changed group in this round. */
  changed: number[];
}
/** One stop for each half of a round. */
export function* rounds(points: Point[], start: Point[]): Generator<Round> {
  let groups: number[] = points.map(() => -1), changed: number[] = [], half = 0;
  yield { kind: "start", round: 0, groups, centres: start, total: 0, changed };
  for (const step of kMeans(points, start)) {
    const round = Math.floor(half / 2) + 1, assign = half++ % 2 === 0;
    if (assign) changed = step.groups.flatMap((g, i) => (g === groups[i] ? [] : [i]));
    groups = [...step.groups];
    const now = { round, groups, centres: [...step.centres], total: total(points, groups, step.centres), changed };
    // (The means of the same groups are the same centres.)
    if (assign && !changed.length) return yield { kind: "end", ...now };
    yield { kind: assign ? "assign" : "move", ...now };
  }
}

export interface Step extends Omit<Round, "kind"> {
  /** point: one point finds its centre. centre: one centre goes to its mean. */
  kind: "start" | "point" | "assign" | "centre" | "end";
  /** The point, or the centre, of this step. */
  i: number;
  /** The centres the distances were measured from. */
  from: Point[];
}
/** In the first round one point at a time; then one round at a time, but every centre by itself. */
export function* walk(points: Point[], start: Point[]): Generator<Step> {
  let groups: number[] = points.map(() => -1), centres = [...start];
  const sum = () => points.reduce((all, p, i) => all + (groups[i] < 0 ? 0 : squared(p, centres[groups[i]])), 0);
  yield { kind: "start", round: 0, i: -1, groups, centres, from: centres, total: 0, changed: [] };
  for (let round = 1; ; round++) {
    const from = centres, changed: number[] = [];
    for (let i = 0; i < points.length; i++) {
      const g = nearest(points[i], centres);
      if (g !== groups[i]) changed.push(i);
      groups = groups.map((old, j) => (j === i ? g : old));
      if (round === 1) yield { kind: "point", round, i, groups, centres, from, total: sum(), changed: [i] };
    }
    if (!changed.length) return yield { kind: "end", round, i: -1, groups, centres, from, total: sum(), changed };
    if (round > 1) yield { kind: "assign", round, i: -1, groups, centres, from, total: sum(), changed };
    for (let g = 0; g < centres.length; g++) {
      const mean = centreOf(points, groups, g, centres[g]);
      centres = centres.map((old, j) => (j === g ? mean : old));
      yield { kind: "centre", round, i: g, groups, centres, from, total: sum(), changed };
    }
  }
}

/** The borders between the centres: on each of these pieces of line two centres are equally far, and no other is nearer. */
export function borders(centres: readonly Point[], area: { min: Point; max: Point }): [Point, Point][] {
  const out: [Point, Point][] = [];
  for (let a = 0; a < centres.length; a++) for (let b = a + 1; b < centres.length; b++) {
    const p = centres[a], q = centres[b], along = { x: p.y - q.y, y: q.x - p.x };
    if (!along.x && !along.y) continue;
    const middle = { x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 };
    let from = -Infinity, to = Infinity;
    /** Keeps the part where start + t × slope is not below zero. */
    const keep = (start: number, slope: number) => {
      if (Math.abs(slope) < 1e-12) return void (start < 0 && (to = -Infinity));
      if (slope > 0) from = Math.max(from, -start / slope);
      else to = Math.min(to, -start / slope);
    };
    keep(middle.x - area.min.x, along.x); keep(area.max.x - middle.x, -along.x);
    keep(middle.y - area.min.y, along.y); keep(area.max.y - middle.y, -along.y);
    centres.forEach((c, i) => {
      if (i !== a && i !== b) keep(squared(middle, c) - squared(middle, p), 2 * (along.x * (p.x - c.x) + along.y * (p.y - c.y)));
    });
    if (from < to) out.push([from, to].map((t) => ({ x: middle.x + t * along.x, y: middle.y + t * along.y })) as [Point, Point]);
  }
  return out;
}
