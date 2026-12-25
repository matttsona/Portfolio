// The road of the course's path (course-path.ts), as SVG paths between one stop and the next. No DOM: also run by
// `node --test`.
export interface Point {
  x: number;
  y: number;
}
/** A place the road goes through: a lesson; or, with `above`, the gate of a course, which it reaches from that height. */
export interface Stop extends Point {
  /** Which row of its course it is in. */
  row: number;
  above?: number;
}

/** px: how round a bend is, where there is room. */
const ROUND = 36;
/** The road is made of cells this large (CoursePath.astro): its middle lies on them. */
const CELL = 3;

/** The rows go to the right and to the left in turn, as one walks. */
export const wayOf = (row: number): 1 | -1 => (row % 2 ? -1 : 1);

const snap = ({ x, y }: Point): Point => ({ x: Math.round(x / CELL) * CELL, y: Math.round(y / CELL) * CELL });

/** Straight stretches, with every corner rounded as much as the shorter of the two allows. */
export function bend(points: readonly Point[]): string {
  const all = points.map(snap).filter((point, i, all) => !i || point.x !== all[i - 1].x || point.y !== all[i - 1].y);
  let d = `M${all[0].x} ${all[0].y}`;
  for (let i = 1; i < all.length - 1; i++) {
    const [before, corner, after] = [all[i - 1], all[i], all[i + 1]];
    const long = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y), into = long(before, corner), out = long(corner, after);
    // (A stretch between two corners is shared by them.)
    const round = Math.min(ROUND, i > 1 ? into / 2 : into, i < all.length - 2 ? out / 2 : out);
    const at = (to: Point, length: number) => `${corner.x + ((to.x - corner.x) * round) / length} ${corner.y + ((to.y - corner.y) * round) / length}`;
    d += `L${at(before, into)}Q${corner.x} ${corner.y} ${at(after, out)}`;
  }
  const last = all[all.length - 1];
  return `${d}L${last.x} ${last.y}`;
}

/** From one stop to the next. `side`: how far beside the last stop of a row it turns, clear of the names. */
export function stretch(from: Stop, to: Stop, side: number): string {
  if (to.above !== undefined) {
    const x = from.x + wayOf(from.row) * side;
    return bend([from, { x, y: from.y }, { x, y: to.above }, { x: to.x, y: to.above }, to]);
  }
  if (from.above !== undefined || from.row === to.row) return bend([from, to]);
  const x = from.x + wayOf(from.row) * side;
  return bend([from, { x, y: from.y }, { x, y: to.y }, to]);
}
