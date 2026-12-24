// The numbers of the course's map: where it is looked at from, which names have room, where the words of a lesson are
// on their sphere. Pure: also run by `node --test`.
export interface Size {
  width: number;
  height: number;
}
/** A point of the map is on screen at `x + k * point.x`, `y + k * point.y`. */
export interface View {
  x: number;
  y: number;
  k: number;
}
export interface Box {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

/** px kept free around the map when all of it is shown, and under it for the buttons. */
const MARGIN = 14, FOOT = 76;
/** Never larger than this when all of it is shown: a course of three lessons is not a poster. */
const LARGEST = 1.25;
export const CLOSEST = 2.5;

export function fit(map: Size, stage: Size): View {
  const k = Math.min(LARGEST, Math.max(0.05, Math.min((stage.width - 2 * MARGIN) / map.width, (stage.height - MARGIN - FOOT) / map.height)));
  return { k, x: (stage.width - map.width * k) / 2, y: MARGIN + (stage.height - MARGIN - FOOT - map.height * k) / 2 };
}

/** Closer or farther, with the point under `at` where it is; never farther than the whole map. */
export function zoom(view: View, by: number, at: { x: number; y: number }, map: Size, stage: Size): View {
  const k = Math.min(CLOSEST, Math.max(fit(map, stage).k, view.k * by)), ratio = k / view.k;
  return within({ k, x: at.x - (at.x - view.x) * ratio, y: at.y - (at.y - view.y) * ratio }, map, stage);
}

/** The middle of the stage always has some of the map under it: it cannot be dragged away and lost. */
export function within({ x, y, k }: View, map: Size, stage: Size): View {
  const keep = (at: number, long: number, room: number) => Math.min(room / 2, Math.max(room / 2 - long * k, at));
  return { k, x: keep(x, map.width, stage.width), y: keep(y, map.height, stage.height) };
}

/** The least the map has to move to have a point inside the stage, this far from its sides. */
export function reveal(view: View, point: { x: number; y: number }, stage: Size, margin: { x: number; y: number }): View {
  const move = (at: number, room: number, free: number) => (free * 2 >= room ? room / 2 - at : at < free ? free - at : at > room - free ? room - free - at : 0);
  return { ...view, x: view.x + move(view.x + point.x * view.k, stage.width, margin.x), y: view.y + move(view.y + point.y * view.k, stage.height, margin.y) };
}

const meet = (a: Box, b: Box) => a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;

/** Which names can be read, taken in order: one that would lie on another, or on a mark that is not its own, waits for more room. */
export function namesWithRoom(names: readonly Box[], marks: readonly Box[], order: readonly number[]): Set<number> {
  const shown = new Set<number>();
  for (const i of order) if (!marks.some((mark, j) => j !== i && meet(mark, names[i])) && ![...shown].some((j) => meet(names[j], names[i]))) shown.add(i);
  return shown;
}

export interface Spot {
  x: number;
  y: number;
  z: number;
}
export interface Turn {
  yaw: number;
  pitch: number;
}

/** `n` places on a sphere of radius 1, as far from each other as can be: a spiral from pole to pole. */
export function spots(n: number): Spot[] {
  return Array.from({ length: n }, (_, i) => {
    const y = n === 1 ? 0 : (1 - (2 * i + 1) / n) * 0.92, around = Math.sqrt(1 - y * y), turn = i * Math.PI * (3 - Math.sqrt(5));
    return { x: Math.sin(turn) * around, y, z: Math.cos(turn) * around };
  });
}

/** Where a place is once the sphere has turned: x to the right, y down, z towards the reader. */
export function turned({ x, y, z }: Spot, { yaw, pitch }: Turn): Spot {
  const across = x * Math.cos(yaw) + z * Math.sin(yaw), deep = z * Math.cos(yaw) - x * Math.sin(yaw);
  return { x: across, y: y * Math.cos(pitch) - deep * Math.sin(pitch), z: deep * Math.cos(pitch) + y * Math.sin(pitch) };
}

/** The turn that brings a place in front, by the shortest way from `now`. */
export function facing({ x, y, z }: Spot, now: Turn): Turn {
  const yaw = -Math.atan2(x, z), around = Math.PI * 2;
  return { yaw: yaw + Math.round((now.yaw - yaw) / around) * around, pitch: Math.atan2(y, Math.hypot(x, z)) };
}
