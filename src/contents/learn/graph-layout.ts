// Where each lesson stands on the map: near those it is tied to and to those of its course, and never under the name of
// another. The same lessons always give the same map: nothing is drawn by lot.
export interface Place {
  x: number;
  y: number;
}
interface Tie {
  from: number;
  to: number;
  weight: number;
  main: boolean;
}

/** px, the room of a lesson with its name under the mark. */
export const ROOM = { width: 176, height: 96 };
/** How much wider than tall the map is: for a wide stage, for the low one of a laptop, and for that of a phone. */
export const PROPORTIONS = [1.6, 2.4, 0.68];
/** How much of it is left empty: so many times the room of its lessons. */
const AIR = 1.25;
const ROUNDS = 600;

/** `groups`: the course of each lesson, by number. `wide`: how much wider than tall. */
export function placeNodes(groups: readonly number[], ties: readonly Tie[], wide: number): { places: Place[]; width: number; height: number } {
  const n = groups.length, courses = Math.max(1, new Set(groups).size), far = 90 * Math.sqrt(n);
  // The courses around a circle, and the lessons of each around its own point, in a spiral.
  const seen = new Map<number, number>();
  const at = groups.map((group): Place => {
    const k = seen.get(group) ?? 0, turn = (2 * Math.PI * group) / courses + Math.PI, own = k * 2.4;
    seen.set(group, k + 1);
    return { x: (Math.cos(turn) * far + Math.cos(own) * 34 * Math.sqrt(k + 0.5)) * wide, y: Math.sin(turn) * far + Math.sin(own) * 34 * Math.sqrt(k + 0.5) };
  });
  // (Distances as if the map were as tall as it is wide.)
  const span = 190;
  for (let round = 0; round < ROUNDS; round++) {
    const heat = 1 - round / ROUNDS, push = at.map(() => ({ x: 0, y: 0 }));
    const pull = (a: number, b: number, strength: number) => {
      const x = (at[b].x - at[a].x) / wide, y = at[b].y - at[a].y;
      push[a].x += x * strength;
      push[a].y += y * strength;
      push[b].x -= x * strength;
      push[b].y -= y * strength;
    };
    for (let a = 0; a < n; a++) for (let b = a + 1; b < n; b++) {
      const x = (at[b].x - at[a].x) / wide, y = at[b].y - at[a].y, square = Math.max(1, x * x + y * y);
      pull(a, b, -(span * span) / square / 14 - (groups[a] === groups[b] ? 0 : (span * span) / square / 28));
    }
    for (const { from, to, weight, main } of ties) pull(from, to, (main ? 0.03 : 0.006) * Math.min(3, 1 + weight / 4));
    for (let a = 0; a < n; a++) {
      push[a].x -= (at[a].x / wide) * 0.02;
      push[a].y -= at[a].y * 0.02;
      const length = Math.hypot(push[a].x, push[a].y) || 1, most = 4 + 40 * heat;
      const step = Math.min(length, most) / length;
      at[a].x += push[a].x * step * wide;
      at[a].y += push[a].y * step;
    }
  }
  // Then to its measure, and a little apart where two still share some room.
  const height = Math.sqrt((n * ROOM.width * ROOM.height * AIR) / wide), size = { x: height * wide - ROOM.width, y: height - ROOM.height };
  for (const side of ["x", "y"] as const) {
    const all = at.map((place) => place[side]), least = Math.min(...all), long = Math.max(...all) - least || 1;
    for (const place of at) place[side] = ((place[side] - least) / long) * Math.max(0, size[side]);
  }
  for (let round = 0; round < 600 && spread(at, 0.52); round++);
  const x0 = Math.min(...at.map(({ x }) => x)), y0 = Math.min(...at.map(({ y }) => y));
  const places = at.map(({ x, y }) => ({ x: Math.round(x - x0 + ROOM.width / 2), y: Math.round(y - y0 + ROOM.height / 2) }));
  return {
    places,
    width: Math.max(ROOM.width, ...places.map(({ x }) => x + ROOM.width / 2)),
    height: Math.max(ROOM.height, ...places.map(({ y }) => y + ROOM.height / 2)),
  };
}

/** Moves apart, by a part of the way, those that share some room: along the side where less is missing. */
function spread(at: Place[], part: number): boolean {
  let moved = false;
  for (let a = 0; a < at.length; a++) for (let b = a + 1; b < at.length; b++) {
    const x = at[b].x - at[a].x, y = at[b].y - at[a].y, overX = ROOM.width + 1 - Math.abs(x), overY = ROOM.height + 1 - Math.abs(y);
    if (overX <= 0 || overY <= 0) continue;
    moved = true;
    if (overX / ROOM.width < overY / ROOM.height) {
      const by = overX * part * (x < 0 ? -1 : 1);
      at[a].x -= by;
      at[b].x += by;
    } else {
      const by = overY * part * (y < 0 ? -1 : 1);
      at[a].y -= by;
      at[b].y += by;
    }
  }
  return moved;
}
