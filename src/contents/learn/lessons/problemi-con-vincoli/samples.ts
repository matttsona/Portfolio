// What the demos show: the sudokus, the map of Italy, a search told as a tree, a removal told box by box, and maps drawn
// at random. Pure (tests/unit/lesson-problemi-con-vincoli.test.ts).
import italy from "./data/italia.json" with { type: "json" };
import { type Domains, type How, type Problem, remove, run, search, sudoku } from "./model.ts";

const boxesOf = (digits: string): number[] => Array.from(digits, Number);
/** Ours, made for this lesson; each has one solution. The small one is written as the text shows it. */
// #region clues
export const clues = [0, 0, 0, 0, 0, 2, 1, 0, 0, 4, 0, 3, 0, 0, 0, 0];
// #endregion
export const SMALL = clues;
export const EASY = boxesOf("100007084009250106000004200000085000480000091000340000006500000305061800290800005");
export const HARD = boxesOf("000250000009000408020009000164000205000600030000000000900030840053010000006020007");

/** Boxes that hold the same number as one of their neighbours. */
export function clashing(boxes: readonly number[]): number[] {
  const { near } = sudoku(boxes);
  return boxes.flatMap((value, box) => (value && near[box].some((other) => boxes[other] === value) ? [box] : []));
}
/** The numbers that no neighbour of a box has. */
export function fitting(boxes: readonly number[], box: number): number[] {
  const { near } = sudoku(boxes), side = Math.sqrt(boxes.length);
  return Array.from({ length: side }, (_, i) => i + 1).filter((value) => !near[box].some((other) => boxes[other] === value));
}
/** Is there a second solution? Null if it is not known after `most` attempts. */
export function isUnique(boxes: readonly number[], most = 20_000): boolean | null {
  let attempts = 0, found = 0;
  for (const { solved } of search(sudoku(boxes))) {
    if (solved && ++found > 1) return false;
    if (!solved && ++attempts > most) return null;
  }
  return true;
}

/** An attempt of the search in order, as the tree draws it. */
export interface Attempt {
  box: number;
  value: number;
  /** How many boxes have been filled on this road, this one included. */
  depth: number;
  /** The road it is on, from 0: a new one starts at each step back. */
  road: number;
  /** The number of the attempt before it on its road, or -1. */
  from: number;
  /** The grid after it. */
  boxes: number[];
  /** The next box, and what fits in it: nothing means a dead end. -1 when the grid is full. */
  next: number;
  fits: readonly number[];
}
export function attemptsOf(boxes: readonly number[]): Attempt[] {
  const attempts: Attempt[] = [], clues = boxes.filter(Boolean).length, now = [...boxes], line: number[] = [];
  let road = 0;
  for (const { path, left, solved } of search(sudoku(boxes), { chain: false, fewest: false })) {
    if (solved) break;
    const filled = path.slice(clues), box = filled.at(-1)!, depth = filled.length, value = left![box][0];
    if (attempts.length && depth <= attempts.at(-1)!.depth) road++;
    line.length = depth - 1;
    boxes.forEach((given, i) => (now[i] = filled.includes(i) ? left![i][0] : given));
    const next = now.indexOf(0);
    line.push(attempts.push({ box, value, depth, road, from: line.at(-1) ?? -1, boxes: [...now], next, fits: next < 0 ? [] : left![next] }) - 1);
  }
  return attempts;
}

/** One box looked at: what it has taken from its neighbours. */
export interface Removal {
  /** -1 at the start. */
  box: number;
  left: Domains;
  /** The boxes that have lost a value just now. */
  hit: number[];
  /** The box left with nothing, or -1. */
  empty: number;
}
/** The removals from the clues of a sudoku, and from a value tried in one more box. Those that take nothing are left out. */
export function removalsOf(boxes: readonly number[], tried?: { box: number; value: number }): Removal[] {
  const problem = sudoku(boxes), domains = tried ? problem.domains.with(tried.box, [tried.value]) : problem.domains;
  const steps: Removal[] = [{ box: -1, left: domains, hit: [], empty: -1 }];
  remove(problem, domains, domains.flatMap((values, box) => (values.length === 1 ? [box] : [])), true, (box, left) => {
    const before = steps.at(-1)!.left, hit = left.flatMap((values, i) => (values.length < before[i].length ? [i] : []));
    if (hit.length) steps.push({ box, left: [...left], hit, empty: left.findIndex((values) => !values.length) });
  });
  return steps;
}

export const ITALY = italy;
const isTouching = italy.regions.map((_, i) => italy.borders.flatMap(([a, b]) => (a === i ? [b] : b === i ? [a] : [])));
/** The regions, a colour from 1 up for each. */
export const colouring = (colours: number, near: number[][] = isTouching): Problem => ({
  domains: near.map(() => Array.from({ length: colours }, (_, i) => i + 1)), near, agree: (_box, value, _other, its) => value !== its,
});

/** Random numbers from 0 to 1, always the same for a seed (mulberry32). */
function random(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
/** Maps drawn at random: `size` countries, so many borders each on average, three colours. How many can be coloured, and the attempts in the middle. */
export function randomMaps(size: number, borders: number, draws = 200): { yes: number; median: number } {
  const next = random(size * 1000 + borders * 10), attempts: number[] = [];
  let yes = 0;
  for (let i = 0; i < draws; i++) {
    const near: number[][] = Array.from({ length: size }, () => []);
    for (let drawn = 0; drawn < (size * borders) / 2;) {
      const a = Math.floor(next() * size), b = Math.floor(next() * size);
      if (a >= b || near[a].includes(b)) continue;
      near[a].push(b);
      near[b].push(a);
      drawn++;
    }
    const result = run(colouring(3, near));
    attempts.push(result.attempts);
    if (result.solution) yes++;
  }
  // (The upper of the two in the middle, so that it is one of the counts.)
  return { yes, median: attempts.sort((a, b) => a - b)[draws / 2] };
}

export const STRATEGIES: How[] = [{ chain: false, fewest: false }, { chain: true, fewest: false }, { chain: false, fewest: true }, { chain: true, fewest: true }];
