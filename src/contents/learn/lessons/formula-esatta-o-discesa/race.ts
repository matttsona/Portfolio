// The race of the lesson: on tables drawn for it, each way is timed on the reader's own device, a piece at a time. Nothing here touches the page.
import { arrival, descending, drawing, type Grows, type How, type Kind, type Rule, settingsOf, SIZES, solving, type Table, workOfFormula, workOfStep } from "./samples.ts";

export const WAYS = ["formula", "descent", "batches"] as const;
export type Way = (typeof WAYS)[number];
export interface Race {
  grows: Grows;
  kind: Kind;
  rule: Rule;
}
export interface Run {
  /** The table: its place in SIZES. */
  size: number;
  way: Way;
  steps: number;
  work: number;
  ms: number;
  arrived: boolean;
  /** How far the worst weight is from the formula's. */
  left: number;
}
/** ms the descent on all the rows may take; and the rounds of the small batches, that never come to the last digit. */
export const MOST = 3000, ROUNDS = 10;
/** A weight this large is never coming back: the largest true ones are under 5. */
export const GONE = 1e6;
/** A time under LONG ms is measured again, on as many runs as fill ENOUGH ms: the first run is slower, and the clock of a browser is coarse. */
const LONG = 100, ENOUGH = 30;

/** So many steps, without looking where they lead. Stops for breath after so many products. */
function* stepping(table: Table, how: How, steps: number): Generator<undefined> {
  const breath = breathOf(table, how), going = descending(table, how);
  for (let t = 1; t <= steps; t++) {
    going.next();
    if (t % breath === 0) yield;
  }
}
const breathOf = ({ rows }: Table, { size = rows.length }: How) => Math.max(1, Math.round(100_000 / (size * rows[0].length)));
function* timing<T>(clock: { now(): number }, make: () => Generator<undefined, T>): Generator<undefined, { ms: number; value: T }> {
  let from = clock.now();
  const value = yield* make(), first = clock.now() - from;
  if (first >= LONG) return { ms: first, value };
  let times = 0;
  from = clock.now();
  do {
    yield* make();
    times++;
  } while (clock.now() - from < ENOUGH);
  return { ms: (clock.now() - from) / times, value };
}

/** One draw: the three tables, from the smallest, and on each the three ways. `add` hears of every run; what is yielded says what is under way. */
export function* racing(clock: { now(): number }, { grows, kind, rule }: Race, seed: number, add: (run: Run) => void): Generator<{ size: number; way: Way }, void> {
  for (const [size, shape] of SIZES[grows].entries()) {
    const [n, d] = shape, saying = function* <T>(way: Way, work: Generator<undefined, T>): Generator<{ size: number; way: Way }, T> {
      for (;;) {
        const { done, value } = work.next();
        if (done) return value;
        yield { size, way };
      }
    };
    const table = yield* saying("formula", drawing(kind, n, d, seed)), { ms, value: best } = yield* saying("formula", timing(clock, () => solving(table)));
    add({ size, way: "formula", steps: 0, work: workOfFormula(n, d), ms, arrived: true, left: 0 });
    const hasArrived = arrival(rule, best, table), settings = settingsOf(kind, shape, rule);
    for (const way of ["descent", "batches"] as const) {
      const how = settings[way], batch = how.size ?? n, breath = breathOf(table, how), end = way === "batches" && rule === "exact" ? ROUNDS * Math.floor(n / batch) : Infinity, from = clock.now();
      let steps = 0, arrived = false, weights: number[] = [];
      for (const now of descending(table, how)) {
        steps++;
        weights = now;
        // (Too large a rate for this draw, and the weights run away.)
        if ((arrived = hasArrived(now)) || steps >= end || !(Math.abs(now[0]) < GONE)) break;
        if (steps % breath === 0) {
          if (clock.now() - from >= MOST) break;
          yield { size, way };
        }
      }
      let spent = clock.now() - from;
      // (To look, after a full step, costs nothing beside it; after a small one it does.)
      if (spent < LONG || way === "batches") ({ ms: spent } = yield* saying(way, timing(clock, () => stepping(table, how, steps))));
      add({ size, way, steps, work: steps * workOfStep(batch, d), ms: spent, arrived, left: Math.max(...weights.map((weight, j) => Math.abs(weight - best[j]))) });
    }
  }
}
