// What the demos show: noughts and crosses worked out once for all, the end of a game as a tree, and a small tree of
// points in every order of its branches. Pure (tests/unit/lesson-minimax.test.ts).
import { alphabeta, type Board, free, isOver, minimax, play, type Tree, winner } from "./model.ts";

const known = new Map<string, number>();
/** What a position is worth, by the lesson's rule; each one worked out a single time, to answer at once. */
export function worth(board: Board, turn: number): number {
  const key = `${turn} ${board}`;
  let value = known.get(key);
  if (value === undefined) {
    const next = isOver(board) ? [winner(board)] : free(board).map((square) => worth(play(board, square, turn), -turn));
    value = turn === 1 ? Math.max(...next) : Math.min(...next);
    known.set(key, value);
  }
  return value;
}
/** The centre, the corners, the sides. */
const TASTE = [4, 0, 2, 6, 8, 1, 3, 5, 7];
/** The machine's move: a win at once if there is one, or else the first of the best. */
export function reply(board: Board): number {
  const ways = TASTE.filter((square) => board[square] === 0).map((square) => ({ square, after: play(board, square, -1) }));
  const least = Math.min(...ways.map(({ after }) => worth(after, 1)));
  return (ways.find(({ after }) => winner(after) === -1) ?? ways.find(({ after }) => worth(after, 1) === least)!).square;
}
/** The board after some moves, one digit a square. */
export const boardOf = (moves: string, first: number): Board => [...moves].reduce<Board>((board, square, i) => play(board, +square, i % 2 ? -first : first), Array(9).fill(0));

/** A position of a game's end, in the order minimax reaches them. */
export interface Place {
  board: Board;
  /** The one it comes from; -1 for the first. */
  from: number;
  /** The moves made to get there. */
  depth: number;
  value: number;
  /** Where the drawing has it: the middle of the ends under it. */
  x: number;
}
/** What minimax says as it goes: a place reached, and the same place once its value is known (at once, for an end). */
export interface Told {
  at: number;
  known: boolean;
}
export function follow(board: Board): { places: Place[]; told: Told[]; ends: number } {
  const places: Place[] = [], told: Told[] = [], open: number[] = [];
  let ends = 0;
  minimax(board, 1, (now, value) => {
    if (value === undefined) {
      const at = places.push({ board: now, from: open.at(-1) ?? -1, depth: open.length, value: 0, x: 0 }) - 1;
      open.push(at);
      if (!isOver(now)) told.push({ at, known: false });
      return;
    }
    const at = open.pop()!, under = places.filter(({ from }) => from === at);
    places[at].value = value;
    places[at].x = under.length ? (under[0].x + under.at(-1)!.x) / 2 : ends++;
    told.push({ at, known: true });
  });
  return { places, told, ends };
}

/** The points at the bottom of the small tree: two choices of the reader's around one of the other's. */
export const POINTS = [3, 5, 8, 2, 1, 4, 9, 6];
/** The same branches, each pair the wrong way round. */
export const BADLY = [6, 9, 4, 1, 2, 8, 5, 3];
/** Its positions are numbered as in a list: 1 on top, 2n and 2n + 1 under n, from 8 the bottom. */
export const FIRST_END = 8;
export const isYours = (node: number) => node === 1 || (node >= 4 && node < FIRST_END);
const branches = (points: readonly number[], node = 1): Tree => (node >= FIRST_END ? points[node - FIRST_END] : [branches(points, 2 * node), branches(points, 2 * node + 1)]);
/** The value of every position, by its number. */
export function valuesIn(points: readonly number[]): number[] {
  const values = [0, ...Array<number>(FIRST_END - 1).fill(0), ...points];
  for (let node = FIRST_END - 1; node > 0; node--) values[node] = (isYours(node) ? Math.max : Math.min)(values[2 * node], values[2 * node + 1]);
  return values;
}
/** The two branches of a position change places, with all they hold. */
export function swap(points: readonly number[], node: number): number[] {
  const all = [...points], depth = Math.floor(Math.log2(node)), wide = FIRST_END >> depth, from = (node - (1 << depth)) * wide;
  const [left, right] = [all.slice(from, from + wide / 2), all.slice(from + wide / 2, from + wide)];
  all.splice(from, wide, ...right, ...left);
  return all;
}

/** Alpha-beta at work on the small tree, after each branch looked at. */
export interface Look {
  node: number;
  alpha: number;
  beta: number;
  best: number;
  /** The branch just looked at; 0 when the position has just been reached. */
  branch: number;
  /** What is known of each position so far, by its number. */
  found: Record<number, number>;
  /** The branches skipped so far. */
  cut: number[];
}
export function look(points: readonly number[]): Look[] {
  const tree = branches(points), numbers = new Map<Tree, number>(), steps: Look[] = [];
  const number = (node: Tree, at: number): void => {
    numbers.set(node, at);
    if (typeof node !== "number") node.forEach((branch, i) => number(branch, 2 * at + i));
  };
  number(tree, 1);
  let found: Look["found"] = {}, cut: number[] = [];
  alphabeta(tree, true, undefined, undefined, (place, alpha, beta, best, way) => {
    const node = numbers.get(place)!, branch = way === undefined ? 0 : numbers.get(way)!;
    if (branch) found = { ...found, [branch]: typeof way === "number" ? way : found[branch], [node]: best };
    if (branch === 2 * node && alpha >= beta) cut = [...cut, branch + 1];
    steps.push({ node, alpha, beta, best, branch, found, cut });
  });
  return steps;
}
/** How many ends alpha-beta looks at. */
export const endsSeen = (points: readonly number[]) => look(points).filter(({ branch }) => branch >= FIRST_END).length;

/** Connect four, the reader to move: at 4 moves ahead column 4 seems to hold, at 6 it is lost like the others. */
export const TRAP = "463166526412357567";
