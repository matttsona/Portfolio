// The lesson's solver (Davis, Logemann and Loveland, 1962): the demos run it and the text shows it, region by region.
// A letter is a number (A is 1, B is 2…), "not A" is −1. Pure (tests/unit/lesson-logica.test.ts).

// #region clauses
export const clauses = [-1, -2, 0, -1, -3, 0, 1, 2, 3, 0, 1, 2, 0, -1, -2, -3, 0, 1, 3, 0, 2, 3, 0];
// #endregion

/** From the flat list, where 0 closes a clause, to a list for each clause. */
export function split(flat: readonly number[]): number[][] {
  const all: number[][] = [[]];
  for (const number of flat) {
    if (number) all.at(-1)!.push(number);
    else all.push([]);
  }
  return all.slice(0, -1);
}

/** Why the last value was given: the only one a clause left, a guess, or the other value after a guess that failed. */
export type Reason = "start" | "forced" | "guess" | "other";
export interface Step {
  /** What is left of the clauses. */
  left: number[][];
  /** The values given so far, in order. */
  given: number[];
  why: Reason;
}

// #region simplify
export function simplify(clauses: number[][], given: number) {
  const left: number[][] = [];
  for (const clause of clauses) {
    if (clause.includes(given)) continue;
    left.push(clause.filter((letter) => letter !== -given));
  }
  return left;
}
// #endregion

// #region solve
export function* solve(left: number[][], given: number[] = [], why: Reason = "start"): Generator<Step, number[] | null> {
  yield { left, given, why };
  if (left.length === 0) return given;
  if (left.some((clause) => clause.length === 0)) return null;
  const single = left.find((clause) => clause.length === 1);
  if (single) {
    return yield* solve(simplify(left, single[0]), [...given, single[0]], "forced");
  }
  const letter = Math.abs(left[0][0]);
  const found = yield* solve(simplify(left, letter), [...given, letter], "guess");
  if (found) return found;
  return yield* solve(simplify(left, -letter), [...given, -letter], "other");
}
// #endregion
