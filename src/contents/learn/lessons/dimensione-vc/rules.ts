// Five kinds of model, and the colourings each can give to a handful of points: for every one, a rule that gives it, or
// none. A colouring is written with a digit for each point, "1" full and "0" empty. Pure
// (tests/unit/lesson-dimensione-vc.test.ts).

export interface Place {
  x: number;
  y: number;
}
export type Kind = "threshold" | "either" | "interval" | "line" | "rectangle";
/** The most points each can shatter. The first three look only at the horizontal measure. */
export const DIMENSION: Record<Kind, number> = { threshold: 1, either: 2, interval: 2, line: 3, rectangle: 4 };

/** Where the rule says "full", and the edges to draw. */
export interface Rule {
  full(place: Place): boolean;
  edges: Place[][];
}
/** The points stand on whole numbers, from -EDGE to EDGE. */
export const EDGE = 3;
/** Beyond the edge of every drawing. */
const FAR = 50;

/** Every colouring of n points: "000", "001", "010"… */
export const allColourings = (n: number) => Array.from({ length: 2 ** n }, (_, i) => i.toString(2).padStart(n, "0"));
export const colour = (points: readonly Place[], full: Rule["full"]) => points.map((point) => (full(point) ? "1" : "0")).join("");

const upright = (x: number): Place[] => [{ x, y: -FAR }, { x, y: FAR }];
/** The line a·x + b·y = c, full where a·x + b·y > c. */
export function lineRule(a: number, b: number, c: number): Rule {
  const long = Math.hypot(a, b) ** 2, x = (a * c) / long, y = (b * c) / long;
  return { full: (p) => a * p.x + b * p.y > c, edges: [[{ x: x - FAR * b, y: y + FAR * a }, { x: x + FAR * b, y: y - FAR * a }]] };
}
function boxRule(x0: number, x1: number, y0 = -FAR, y1 = FAR): Rule {
  const edges = y1 === FAR ? [upright(x0), upright(x1)] : [[{ x: x0, y: y0 }, { x: x1, y: y0 }, { x: x1, y: y1 }, { x: x0, y: y1 }, { x: x0, y: y0 }]];
  return { full: ({ x, y }) => x > x0 && x < x1 && y > y0 && y < y1, edges };
}

/** Halfway between one measure and the next, and beyond the first and the last. */
function cuts(points: readonly Place[]): number[] {
  const xs = [...new Set(points.map(({ x }) => x))].sort((a, b) => a - b);
  return [xs[0] - 0.5, ...xs.slice(1).map((x, i) => (x + xs[i]) / 2), xs.at(-1)! + 0.5];
}
/** The rules worth trying: for any other of the same kind, one of these gives the same colouring. */
const CANDIDATES: Record<Exclude<Kind, "line">, (points: readonly Place[], full: readonly Place[]) => Rule[]> = {
  threshold: (points) => cuts(points).map((x) => ({ full: (p) => p.x > x, edges: [upright(x)] })),
  either: (points) => cuts(points).flatMap((x) => [{ full: (p) => p.x > x, edges: [upright(x)] }, { full: (p) => p.x < x, edges: [upright(x)] }]),
  // (With no full point, one that holds none: here to the left of them all, below in the corner.)
  interval(points) {
    const at = cuts(points);
    return [boxRule(at[0] - 0.5, at[0]), ...at.flatMap((from, i) => at.slice(i + 1).map((to) => boxRule(from, to)))];
  },
  // (The smallest around the full points: a bigger one holds the same empty ones, or more.)
  rectangle(points, full) {
    if (!full.length) return [boxRule(EDGE + 0.4, EDGE + 0.9, EDGE + 0.4, EDGE + 0.9)];
    const xs = full.map(({ x }) => x), ys = full.map(({ y }) => y);
    return [boxRule(Math.min(...xs) - 0.4, Math.max(...xs) + 0.4, Math.min(...ys) - 0.4, Math.max(...ys) + 0.4)];
  },
};

/** The point of the segment from a to b that is nearest to p. */
function nearestOn(p: Place, a: Place, b: Place): Place {
  const dx = b.x - a.x, dy = b.y - a.y, long = dx * dx + dy * dy;
  const t = long ? Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / long)) : 0;
  return { x: a.x + t * dx, y: a.y + t * dy };
}
/**
 * The line that leaves the widest empty strip between full and empty points, or null if none parts them: it stands
 * halfway between the two nearest places of the two sides, which are two points, or a point and a segment.
 */
function widest(full: readonly Place[], empty: readonly Place[]): Rule | null {
  if (!empty.length) return lineRule(0, 1, Math.min(...full.map(({ y }) => y)) - 0.6);
  if (!full.length) return lineRule(0, 1, Math.max(...empty.map(({ y }) => y)) + 0.6);
  const pairs = [
    ...full.flatMap((p) => empty.flatMap((a) => empty.map((b) => [p, nearestOn(p, a, b)]))),
    ...empty.flatMap((p) => full.flatMap((a) => full.map((b) => [nearestOn(p, a, b), p]))),
  ];
  let best: Rule | null = null, room = 1e-9;
  for (const [p, q] of pairs) {
    const a = p.x - q.x, b = p.y - q.y, long = Math.hypot(a, b);
    if (!long) continue;
    const c = (a * (p.x + q.x) + b * (p.y + q.y)) / 2, side = ({ x, y }: Place) => (a * x + b * y - c) / long;
    const least = Math.min(...full.map(side), ...empty.map((place) => -side(place)));
    if (least > room) [best, room] = [lineRule(a, b, c), least];
  }
  return best;
}

/** A rule of this kind that gives this colouring, or null: no rule of this kind does. */
export function ruleFor(kind: Kind, points: readonly Place[], colouring: string): Rule | null {
  const full = points.filter((_, i) => colouring[i] === "1");
  if (kind === "line") return widest(full, points.filter((_, i) => colouring[i] === "0"));
  return CANDIDATES[kind](points, full).find((rule) => colour(points, rule.full) === colouring) ?? null;
}
/** The smallest figure with straight sides around these points: its corners in order, and the first again. */
export function hull(points: readonly Place[]): Place[] {
  const sorted = [...points].sort((a, b) => a.x - b.x || a.y - b.y);
  if (sorted.length < 3) return sorted;
  const half = (list: Place[]) => {
    const kept: Place[] = [];
    for (const p of list) {
      // (A corner that would bend the wrong way, or not at all, goes.)
      while (kept.length > 1 && (kept.at(-1)!.x - kept.at(-2)!.x) * (p.y - kept.at(-2)!.y) <= (kept.at(-1)!.y - kept.at(-2)!.y) * (p.x - kept.at(-2)!.x)) kept.pop();
      kept.push(p);
    }
    return kept.slice(0, -1);
  };
  const around = [...half(sorted), ...half([...sorted].reverse())];
  return [...around, around[0]];
}
/**
 * What stands in the way of a colouring that cannot be done, to be drawn: for a line, the figures around the two groups,
 * which touch; for the others the smallest full side that takes all the full points, and an empty one with them. With two
 * ways, each place where the colour changes: there is more than one.
 */
export function obstacle(kind: Kind, points: readonly Place[], colouring: string): Place[][] {
  const full = points.filter((_, i) => colouring[i] === "1"), empty = points.filter((_, i) => colouring[i] === "0");
  if (kind === "line") return [hull(full), hull(empty)];
  if (kind === "either") {
    const row = [...points].sort((a, b) => a.x - b.x);
    return row.slice(1).flatMap((point, i) => (full.includes(point) === full.includes(row[i]) ? [] : [upright((point.x + row[i].x) / 2)]));
  }
  if (kind === "threshold") return [upright(Math.min(...full.map(({ x }) => x)) - 0.4)];
  const [box] = CANDIDATES.rectangle(points, full);
  return kind === "rectangle" ? box.edges : [upright(Math.min(...full.map(({ x }) => x)) - 0.4), upright(Math.max(...full.map(({ x }) => x)) + 0.4)];
}
/** Which colourings this kind of model can give to these points, in the order of `allColourings`. */
export const reach = (kind: Kind, points: readonly Place[]) => allColourings(points.length).map((colouring) => ruleFor(kind, points, colouring) !== null);
