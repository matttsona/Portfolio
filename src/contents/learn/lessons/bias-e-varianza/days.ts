// The day the lesson is about: we have made it up, and the lesson says so, because only who knows the right answer can
// tell bias, variance and noise apart. A temperature that goes up and down once in 24 hours, and an instrument that
// is wrong by chance: every seed is another day of measures.
import { learn, pieces } from "./model.ts";

/** °C, how far the instrument is from the truth, as a standard deviation. */
export const NOISE = 2;
/** One measure each half hour, in the middle of it. */
export const COUNT = 48;
export const truthAt = (hour: number) => 14 + 6 * Math.sin((2 * Math.PI * (hour - 9)) / 24);
export const hoursOf = (count: number) => Array.from({ length: count }, (_, i) => ((i + 0.5) * 24) / count);
export const HOURS = hoursOf(COUNT), TRUTH = HOURS.map(truthAt);
/** The notches of the knob: each interval holds the same number of measures. */
export const KNOB = [1, 2, 3, 4, 6, 8, 12, 24, 48];

/**
 * Numbers from 0 to 1 by chance, always the same for the same seed (mulberry32). A plain multiplication, as in the
 * other lessons, would tie the days of two seeds to each other, and here the days must have nothing in common.
 */
function* chance(seed: number): Generator<number> {
  let state = seed;
  while (true) {
    state = (state + 0x6d2b79f5) | 0;
    let mixed = Math.imul(state ^ (state >>> 15), state | 1);
    mixed ^= mixed + Math.imul(mixed ^ (mixed >>> 7), mixed | 61);
    yield (((mixed ^ (mixed >>> 14)) >>> 0) + 0.5) / 4294967296;
  }
}
/** The measures of a day: the truth, and an error drawn from a bell curve (Box and Muller). */
export function measure(seed: number, count = COUNT): number[] {
  const draws = chance(seed), next = () => draws.next().value as number;
  return hoursOf(count).map((hour) => truthAt(hour) + NOISE * Math.sqrt(-2 * Math.log(next())) * Math.cos(2 * Math.PI * next()));
}
/** What the model says at an hour, after it has learned from the day of this seed. */
export const answerAt = (hour: number, seed: number, m: number, count = COUNT) => learn(measure(seed, count), m)[Math.min(m - 1, Math.floor((hour * m) / 24))];

/** The days the demos draw from: the first twenty seeds. */
export const DAYS = 20;
/** The two hours the reader looks at closely: the hottest and the coldest. */
export const LOOKED = [15, 3] as const;
export const twenty = (hour: number, m: number): number[] => Array.from({ length: DAYS }, (_, i) => answerAt(hour, i + 1, m));

/** With more measures at the same hours: how many each half hour. The bias does not depend on it. */
export const REPEATS = [1, 2, 5, 10];
export function withRepeats(m: number, each: number): ReturnType<typeof pieces> {
  const { bias2, variance, noise } = pieces(TRUTH, m, NOISE), less = variance / each;
  return { bias2, variance: less, noise, error: bias2 + less + noise, training: bias2 + noise - less };
}
export const bestNotch = (each: number) => KNOB.reduce((best, m) => (withRepeats(m, each).error < withRepeats(best, each).error ? m : best));
