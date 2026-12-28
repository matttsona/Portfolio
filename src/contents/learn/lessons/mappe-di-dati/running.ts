// The descents that the demos run on the lesson's own points, a slice at a time (the kit's stepper gives each slice its
// turn), and what is counted once and kept.
import { follow, scattered, weights, type Frame, type Tail } from "./fast.ts";
import { DIGITS, fromPca, kept, nearest, NOISE, placesOf, three } from "./samples.ts";

/** Worked out the first time they are asked for. */
function once<K, V>(make: (key: K) => V): (key: K) => V {
  const known = new Map<K, V>();
  return (key) => {
    if (!known.has(key)) known.set(key, make(key));
    return known.get(key)!;
  };
}
const digitPairs = once((perplexity: number) => weights(DIGITS, perplexity)), noisePairs = once((perplexity: number) => weights(NOISE, perplexity));
const digitStart = once(() => fromPca(DIGITS)), digitNear = once((k: number) => nearest(DIGITS, k)), noiseNear = once((k: number) => nearest(NOISE, k));

/** With a bell on the map a pace of 50 runs away: it takes 1. */
export const rateOf = (tail: Tail) => (tail === "long" ? 50 : 1);
export const digitMap = (perplexity: number, tail: Tail): Generator<Frame> => follow(digitPairs(perplexity), digitStart(0), { tail, rate: rateOf(tail), every: 10 });
export const keptOf = (map: ArrayLike<number>) => kept(digitNear(10), placesOf(map));

export function* threeMap(wide: number, far: number): Generator<Frame> {
  const rows = three(wide, far);
  yield* follow(weights(rows, 15), fromPca(rows), { every: 20 });
}
export const noiseMap = (perplexity: number, seed: number): Generator<Frame> => follow(noisePairs(perplexity), scattered(NOISE.length, seed), { every: 10 });
export const noiseKept = (map: ArrayLike<number>) => kept(noiseNear(5), placesOf(map));
export const noiseFriends = (who: number) => noiseNear(5)[who];
