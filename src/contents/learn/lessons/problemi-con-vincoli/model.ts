// The lesson's solver: boxes, the values each can take, and rules on pairs of boxes. The same functions solve the sudokus,
// the map and the timetable; the demos run them and the text shows them, region by region.
// Pure (tests/unit/lesson-problemi-con-vincoli.test.ts).

// #region problem
export interface Problem {
  domains: number[][];
  near: number[][];
  agree(box: number, value: number, other: number, its: number): boolean;
}
// #endregion

/** For each box, the values it can still take. */
export type Domains = readonly (readonly number[])[];
/** Hears of each box whose neighbours have just been looked at, and of the boxes still to go through. */
export type See = (box: number, left: Domains, list: readonly number[]) => void;

// #region remove
export function remove({ near, agree }: Problem, domains: Domains, changed: number[], chain = true, see: See = () => {}): Domains | null {
  const left = [...domains], list = [...changed];
  while (list.length) {
    const box = list.shift()!;
    for (const other of near[box]) {
      const kept = left[other].filter((value) => left[box].some((its) => agree(other, value, box, its)));
      if (kept.length === left[other].length) continue;
      left[other] = kept;
      if (!chain) continue;
      if (!kept.length) break;
      if (!list.includes(other)) list.push(other);
    }
    see(box, left, list);
    if (chain && left.some((values) => !values.length)) return null;
  }
  return left;
}
// #endregion

/** How the solver goes about it. */
export interface How {
  /** After each value goes on removing, from box to box, as long as something changes. */
  chain: boolean;
  /** Fills first the box with the fewest values left; else the first in order. */
  fewest: boolean;
}
export interface Step {
  /** The boxes given a value so far, the last one just now. */
  path: readonly number[];
  /** What is left after it; null when some box has nothing left. */
  left: Domains | null;
  solved: boolean;
}

/** The boxes still to be given a value. With the chain, a box with one value left has it already. */
const openBoxes = (domains: Domains, path: readonly number[], chain: boolean) =>
  domains.flatMap((values, box) => ((chain ? values.length > 1 : !path.includes(box)) ? [box] : []));

// #region solve
export function* solve(problem: Problem, domains: Domains, { chain, fewest }: How, path: number[] = []): Generator<Step> {
  const open = openBoxes(domains, path, chain);
  if (!open.length) return yield { path, left: domains, solved: true };
  const box = fewest ? open.reduce((best, other) => (domains[other].length < domains[best].length ? other : best)) : open[0];
  for (const value of domains[box]) {
    const left = remove(problem, domains.with(box, [value]), [box], chain);
    const now = [...path, box];
    yield { path: now, left, solved: false };
    if (left) yield* solve(problem, left, { chain, fewest }, now);
  }
}
// #endregion

/** The whole search: first the values the problem already gives, then the attempts. */
export function* search(problem: Problem, how: How = { chain: true, fewest: true }): Generator<Step> {
  const { domains } = problem, given = domains.flatMap((values, box) => (how.chain || values.length === 1 ? [box] : []));
  const left = remove(problem, domains, given, how.chain);
  if (left) yield* solve(problem, left, how, how.chain ? [] : given);
}
/** Goes on to the first solution, or until the roads are over, or for `most` attempts. */
export function run(problem: Problem, how?: How, most = Infinity): { solution: number[] | null; attempts: number; over: boolean } {
  let attempts = 0;
  for (const { left, solved } of search(problem, how)) {
    if (solved) return { solution: left!.map(([value]) => value), attempts, over: true };
    if (++attempts >= most) return { solution: null, attempts, over: false };
  }
  return { solution: null, attempts, over: true };
}

/** A sudoku of side 4 or 9: 0 is an empty box. */
export function sudoku(boxes: readonly number[]): Problem {
  const side = Math.sqrt(boxes.length), block = Math.sqrt(side), all = Array.from({ length: side }, (_, i) => i + 1);
  const row = (box: number) => Math.floor(box / side), column = (box: number) => box % side;
  const square = (box: number) => Math.floor(row(box) / block) * block + Math.floor(column(box) / block);
  return {
    domains: boxes.map((value) => (value ? [value] : all)),
    near: boxes.map((_, box) => boxes.flatMap((_, other) => (other !== box && (row(other) === row(box) || column(other) === column(box) || square(other) === square(box)) ? [other] : []))),
    agree: (_box, value, _other, its) => value !== its,
  };
}
