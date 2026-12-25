// The numbers of the course's map: where it is looked at from, where the names have room, where the words of a lesson are
// on their sphere. Pure: also run by `node --test`.
export interface Size {
  width: number;
  height: number;
}
/** A part of the map, or all of it. */
export interface Part extends Size {
  x: number;
  y: number;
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

/** `foot`: px kept free under it. */
export function fit({ x = 0, y = 0, width, height }: Size & Partial<Part>, stage: Size, foot = FOOT): View {
  const k = Math.min(LARGEST, Math.max(0.05, Math.min((stage.width - 2 * MARGIN) / width, (stage.height - MARGIN - foot) / height)));
  return { k, x: (stage.width - width * k) / 2 - x * k, y: MARGIN + (stage.height - MARGIN - foot - height * k) / 2 - y * k };
}
/** The same, down to the foot of the stage, unless one of these marks would end up under the `buttons` in its corner. */
export function fitOver(part: Size & Partial<Part>, stage: Size, marks: readonly { x: number; y: number }[], buttons: readonly Box[]): View {
  const low = fit(part, stage, MARGIN), under = (box: Box) => marks.some(({ x, y }) => meet(box, { left: low.x + x * low.k - HALF, right: low.x + x * low.k + HALF, top: low.y + y * low.k - HALF, bottom: low.y + y * low.k + HALF }));
  return buttons.some(under) ? fit(part, stage) : low;
}
/** The part of the map with these points, and some room around them for their names. */
export function around(points: readonly { x: number; y: number }[], room: Size): Part {
  const all = (of: (point: { x: number; y: number }) => number, pick: (...all: number[]) => number) => pick(...points.map(of));
  const x = all((point) => point.x, Math.min) - room.width / 2, y = all((point) => point.y, Math.min) - room.height / 2;
  return { x, y, width: all((point) => point.x, Math.max) + room.width / 2 - x, height: all((point) => point.y, Math.max) + room.height - y };
}

/** Closer or farther, with the point under `at` where it is; never farther than the whole map (`least`). */
export function zoom(view: View, by: number, at: { x: number; y: number }, map: Size, stage: Size, least = fit(map, stage).k): View {
  const k = Math.min(CLOSEST, Math.max(least, view.k * by)), ratio = k / view.k;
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

/** px: half a mark at its full size, with some air. */
export const HALF = 16;
/** px from the side of a mark to its name; and how far the others are from a name out of its usual place, in halves of a mark. */
const GAP = 2, CLEAR = 0.6;
/** px kept free between a name that is not in its usual place and the sides of the stage. */
const SIDE = 4;
/** At most so many names give way to one that has no place, and so many times over all of them. */
const YIELD = 2, ROUNDS = 4;

/** Where a name is, from its usual place: under its mark, in the middle. */
export interface Place {
  x: number;
  y: number;
}
/** A mark, with the sizes its name can have: the best first, the smallest last. */
export type Name = Place & { sizes: Size[] };
/** `size`: which one of them. */
export type Placed = Place & { size: number };
type Option = Placed & { box: Box };

/** How far to one side a name under its mark goes, near the end of the stage, as long as it touches it. */
export function leanOf(x: number, width: number, room: number, half = HALF): number {
  const free = Math.max(0, width / 2 - half), lean = Math.max(0, SIDE - x + width / 2) - Math.max(0, x + width / 2 - room + SIDE);
  return Math.max(-free, Math.min(free, lean));
}
/** The places of a name, the best first: under its mark, over it, beside it; in the first two also to one side. */
function placesOf({ width, height }: Size, lean: number, half: number): Place[] {
  const under = half + GAP, free = Math.max(0, width / 2 - half), over = -(2 * under + height), shifts = [0, 0.3, -0.3, 0.6, -0.6, 1, -1].map((share) => share * free);
  const row = (y: number) => shifts.map((x) => ({ x, y })), aside = width / 2 + under, level = -(under + height / 2);
  return [{ x: lean, y: 0 }, ...row(0), ...row(over), ...[0, 12, -12].flatMap((down) => [aside, -aside].map((x) => ({ x, y: level + down })))];
}

/**
 * Where the names go, taken in order: each in the first of its places that is clear of the names before it and of every
 * other mark; a name that has no place as it is takes one in a smaller size. For one that has none, a name or two in the
 * way go elsewhere, as long as they have somewhere to go; the rest wait until the map is closer. `firm`: so many of the
 * first never give way. `half`: half a mark.
 */
export function placeNames(names: readonly Name[], others: readonly Box[], order: readonly number[], stage: Size, { firm = 0, half = HALF } = {}): Map<number, Placed> {
  const options = new Map(order.map((i) => [i, optionsOf(names, i, others, stage, half)])), kept = new Set(order.slice(0, firm)), taken = new Map<number, Option>();
  const inTheWay = ({ box }: Option, of: number) => [...taken].filter(([i, other]) => i !== of && meet(other.box, box)).map(([i]) => i);
  const free = (i: number, only = (_: Option) => true) => options.get(i)!.find((option) => only(option) && !inTheWay(option, i).length);
  const giveWay = (i: number): boolean => options.get(i)!.some((option) => {
    const moving = inTheWay(option, i), before = moving.map((other) => [other, taken.get(other)!] as const);
    if (moving.length > YIELD || moving.some((other) => kept.has(other))) return false;
    taken.set(i, option);
    for (const other of moving) taken.delete(other);
    const found = moving.every((other) => {
      const place = free(other);
      if (place) taken.set(other, place);
      return place;
    });
    if (found) return true;
    taken.delete(i);
    for (const [other, place] of before) taken.set(other, place);
    return false;
  });
  for (const i of order) {
    const place = free(i);
    if (place) taken.set(i, place);
  }
  for (let round = 0, moved = true; moved && round < ROUNDS; round++) {
    moved = false;
    for (const i of order) if (!taken.has(i) && giveWay(i)) moved = true;
  }
  // Smaller to make room, and there is some after all.
  for (const [i, { size }] of taken) {
    const larger = size > 0 && free(i, (option) => option.size < size);
    if (larger) taken.set(i, larger);
  }
  return new Map([...taken].map(([i, { x, y, size }]) => [i, { x, y, size }]));
}
/** The places a name could have if there were no others, in its first size and then in the next. */
function optionsOf(names: readonly Name[], i: number, others: readonly Box[], stage: Size, half: number): Option[] {
  const { x, y, sizes } = names[i], under = half + GAP;
  return sizes.flatMap(({ width, height }, size) => placesOf({ width, height }, leanOf(x, width, stage.width, half), half).flatMap((by, first): Option[] => {
    const left = x + by.x - width / 2, top = y + under + by.y, box = { left, right: left + width, top, bottom: top + height };
    if (first && (box.left < SIDE || box.top < SIDE || box.right > stage.width - SIDE || box.bottom > stage.height - SIDE)) return [];
    // (Out of its usual place it could be taken for another's: farther from all the others than from its own.)
    const far = first ? half * (1 + CLEAR) : half;
    if (others.some((other) => meet(other, box)) || names.some((mark, j) => j !== i && box.left < mark.x + far && box.right > mark.x - far && box.top < mark.y + far && box.bottom > mark.y - far)) return [];
    return [{ ...by, size, box }];
  }));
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
