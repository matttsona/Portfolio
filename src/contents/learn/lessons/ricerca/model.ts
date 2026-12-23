// The search of the lesson "Cercare una strada": one algorithm, with a list of the places to look at. The five methods
// differ in one thing only, the number the list is ordered by. Pure: no DOM (tests/unit/lesson-ricerca.test.ts).

export type Method = "depth" | "breadth" | "cost" | "greedy" | "astar";
export const METHODS: Method[] = ["depth", "breadth", "cost", "greedy", "astar"];

/** A road that leaves a place: where it goes, and how long it is. */
export interface Exit {
  to: number;
  length: number;
}
/** A place in the list. */
export interface Entry {
  place: number;
  /** The place it was found from; -1 for the start. */
  from: number;
  /** The length of the road found up to here. */
  g: number;
  /** The estimate of what is left. */
  h: number;
  rank: number;
}
export interface News extends Entry {
  /** What became of it: new in the list, there already but now with a better number, or left as it was. */
  kept: "new" | "better" | "no";
  /** The road it had in the list, if it was there. */
  was?: number;
}
export interface Step {
  kind: "start" | "taken" | "found" | "arrived" | "empty";
  now: Entry;
  list: Entry[];
  news: News[];
  /** How many places have been taken from the list so far. */
  round: number;
}

// #region rank
export function rank(method: Method, g: number, h: number, round: number, weight = 1): number {
  if (method === "depth") return -round;
  if (method === "breadth") return round;
  if (method === "cost") return g;
  if (method === "greedy") return h;
  return g + weight * h;
}
// #endregion

// #region search
export function* search(exits: (place: number) => Exit[], estimate: (place: number) => number, start: number, goal: number, method: Method, weight?: number): Generator<Step> {
  let round = 0;
  const entry = (place: number, from: number, g: number): Entry =>
    ({ place, from, g, h: estimate(place), rank: rank(method, g, estimate(place), round, weight) });
  let now = entry(start, -1, 0);
  const list = [now];
  const taken = new Set<number>();
  yield { kind: "start", now, list, news: [], round };

  while (list.length > 0) {
    now = list.shift()!;
    taken.add(now.place);
    round = round + 1;
    if (now.place === goal) return yield { kind: "arrived", now, list, news: [], round };
    yield { kind: "taken", now, list, news: [], round };

    const news: News[] = [];
    for (const { to, length } of exits(now.place)) {
      if (!taken.has(to)) news.push(insert(list, entry(to, now.place, now.g + length)));
    }
    yield { kind: "found", now, list, news, round };
  }
  yield { kind: "empty", now, list, news: [], round };
}
// #endregion

// #region insert
function insert(list: Entry[], entry: Entry): News {
  const old = list.findIndex(({ place }) => place === entry.place);
  const was = list[old]?.g;
  if (old >= 0 && list[old].rank <= entry.rank) return { ...entry, kept: "no", was };
  if (old >= 0) list.splice(old, 1);
  const after = list.findIndex(({ rank }) => rank > entry.rank);
  list.splice(after < 0 ? list.length : after, 0, entry);
  return { ...entry, kept: old < 0 ? "new" : "better", was };
}
// #endregion

export interface Result {
  /** The places of the road found, from the start; empty if there is none. */
  road: number[];
  length: number;
  /** Places taken from the list, the goal included. */
  looked: number;
  /** The most places the list held together. */
  widest: number;
}
/** The road up to an entry, back through the places it was found from. */
export function roadTo(end: Entry, taken: Entry[]): number[] {
  const from = new Map(taken.map(({ place, from }) => [place, from])), road = [end.place];
  for (let at = end.from; at >= 0; at = from.get(at)!) road.unshift(at);
  return road;
}
export function resultOf(steps: Iterable<Step>): Result {
  const taken: Entry[] = [];
  let widest = 0;
  for (const { kind, now, list, round } of steps) {
    widest = Math.max(widest, list.length);
    if (kind === "taken") taken.push(now);
    if (kind === "arrived") return { road: roadTo(now, taken), length: now.g, looked: round, widest };
  }
  return { road: [], length: Infinity, looked: taken.length, widest };
}
