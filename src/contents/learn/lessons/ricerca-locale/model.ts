// The lesson's algorithms: going down from a round trip and annealing it. The genetic algorithm is in the kit, because
// "Un orario in tre modi" uses it too. The demos run these functions and the text shows them, region by region. Pure
// (tests/unit/lesson-ricerca-locale.test.ts).
import { type Random, upTo } from "../../../../scripts/learn/kit/genetic.ts";

export * from "../../../../scripts/learn/kit/genetic.ts";

/** A round trip: the cities in the order they are visited. From the last one it goes back to the first. */
export type Trip = readonly number[];

// #region length
export function lengthOf(trip: Trip, km: number[][]) {
  let total = 0;
  for (let i = 0; i < trip.length; i++) {
    const next = (i + 1) % trip.length;
    total = total + km[trip[i]][trip[next]];
  }
  return total;
}
// #endregion

// #region turn
export function turn(trip: Trip, i: number, j: number) {
  return [
    ...trip.slice(0, i),
    ...trip.slice(i, j + 1).reverse(),
    ...trip.slice(j + 1),
  ];
}
// #endregion

// #region change
export function changeOf(trip: Trip, i: number, j: number, km: number[][]) {
  const a = trip[i - 1];
  const b = trip[i];
  const c = trip[j];
  const d = trip[(j + 1) % trip.length];
  return km[a][c] + km[b][d] - km[a][b] - km[c][d];
}
// #endregion

export type Move = readonly [i: number, j: number];
const known = new Map<number, Move[]>();
/** Every stretch that can be turned round, the first city left where it is. (All the others together: the same trip.) */
export function movesOf(n: number): Move[] {
  let moves = known.get(n);
  if (!moves) {
    moves = [];
    for (let i = 1; i < n; i++) for (let j = i + 1; j < n; j++) if (i > 1 || j < n - 1) moves.push([i, j]);
    known.set(n, moves);
  }
  return moves;
}

// #region descend
export function* descend(trip: Trip, km: number[][]) {
  const moves = movesOf(trip.length);
  let failed = 0;
  for (let k = 0; failed < moves.length; k++) {
    const [i, j] = moves[k % moves.length];
    const change = changeOf(trip, i, j, km);
    failed = failed + 1;
    if (change < 0) {
      trip = turn(trip, i, j);
      failed = 0;
    }
    yield { trip, change, i, j };
  }
}
// #endregion

// #region accept
export function accept(change: number, temperature: number, random: Random) {
  if (change <= 0) return true;
  return random() < Math.exp(-change / temperature);
}
// #endregion

// #region anneal
export function* anneal(trip: Trip, km: number[][], random: Random,
  hot = 500, cold = 5, tries = 2000) {
  const moves = movesOf(trip.length);
  let length = lengthOf(trip, km);
  for (let k = 0; k < tries; k++) {
    const temperature = hot * (cold / hot) ** (k / tries);
    const [i, j] = moves[upTo(moves.length, random)];
    const change = changeOf(trip, i, j, km);
    if (accept(change, temperature, random)) {
      trip = turn(trip, i, j);
      length = length + change;
    }
    yield { trip, length, temperature };
  }
}
// #endregion

// #region order
export function orderCross(a: Trip, b: Trip, cut: number) {
  const head = a.slice(0, cut);
  const rest = b.filter((city) => !head.includes(city));
  return [...head, ...rest];
}
// #endregion
