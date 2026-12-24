// The numbers of the course's map: where it is looked at from, where the names have room, where the words of a lesson are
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

/** Times the names left out are given the choice before the others. */
const ROUNDS = 6;
/** px: half a mark, and from its middle to its name. */
const HALF = 16, UNDER = 18;
/** px: a name out of its usual place keeps this far from the middle of the other marks. */
const CLEAR = 27;
/** px kept free between a name that is not in its usual place and the sides of the stage. */
const SIDE = 4;

/** Where a name is, from its usual place: under its mark, in the middle. */
export interface Place {
  x: number;
  y: number;
}
/** The places of a name, the best first: under its mark, over it, beside it; in the first two also to one side, as long as it touches it. */
function placesOf({ width, height }: Size, lean: number): Place[] {
  const free = Math.max(0, width / 2 - HALF), over = -(2 * UNDER + height), shifts = [0, 0.3, -0.3, 0.6, -0.6, 1, -1].map((share) => share * free);
  const row = (y: number) => shifts.map((x) => ({ x, y })), aside = width / 2 + UNDER, level = -(UNDER + height / 2);
  return [{ x: lean, y: 0 }, ...row(0), ...row(over), ...[0, 12, -12].flatMap((down) => [aside, -aside].map((x) => ({ x, y: level + down })))];
}

/**
 * Where the names go, taken in order: each in the first of its places that is clear of the names before it and of every
 * other mark. Those with none then choose first, as long as that makes room for more of them; the rest wait until the map
 * is closer. A name that has no place as a whole takes one with the short of it. `lean`: how far the first place is to one
 * side, near the end of the stage. `firm`: so many keep their turn.
 */
export function placeNames(names: readonly Name[], others: readonly Box[], order: readonly number[], stage: Size, firm = 0): Map<number, Placed> {
  let best = placeInTurn(names, others, order, stage), turns = [...order];
  for (let round = 0, now = best; round < ROUNDS && best.size < order.length; round++) {
    const kept = order.slice(0, firm), left = turns.filter((i) => !now.has(i) && !kept.includes(i));
    turns = [...kept, ...left, ...turns.filter((i) => now.has(i) && !kept.includes(i))];
    now = placeInTurn(names, others, turns, stage);
    if (now.size > best.size) best = now;
  }
  return best;
}
export type Name = Size & Place & { lean: number; short?: Size };
export type Placed = Place & { short: boolean };
function placeInTurn(names: readonly Name[], others: readonly Box[], order: readonly number[], stage: Size): Map<number, Placed> {
  const taken: Box[] = [...others], placed = new Map<number, Placed>();
  for (const i of order) {
    const { x, y, lean, short } = names[i];
    const boxAt = (by: Place, { width, height }: Size): Box => ({ left: x + by.x - width / 2, right: x + by.x + width / 2, top: y + UNDER + by.y, bottom: y + UNDER + by.y + height });
    const placeFor = (size: Size) => placesOf(size, lean).find((by, first) => {
      const box = boxAt(by, size);
      if (first && (box.left < SIDE || box.top < SIDE || box.right > stage.width - SIDE || box.bottom > stage.height - SIDE)) return false;
      // (Out of its usual place it could be taken for another's: farther from all the others than from its own.)
      const free = first ? CLEAR : HALF;
      return !taken.some((other) => meet(other, box)) && !names.some((mark, j) => j !== i && box.left < mark.x + free && box.right > mark.x - free && box.top < mark.y + free && box.bottom > mark.y - free);
    });
    const whole = placeFor(names[i]), place = whole ?? (short && placeFor(short));
    if (!place) continue;
    placed.set(i, { ...place, short: !whole });
    taken.push(boxAt(place, whole ? names[i] : short!));
  }
  return placed;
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
