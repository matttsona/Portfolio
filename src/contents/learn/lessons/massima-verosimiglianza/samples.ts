// What the demos draw: long series of tosses, how wide the top is, the flippers of the Adelie penguins and a bell over
// them, a few tosses with imaginary ones beside. Pure (tests/unit/lesson-massima-verosimiglianza.test.ts).
import flippers from "./data/flippers.json" with { type: "json" };
import { logOf, tosses } from "./model.ts";

/** The lesson's ten tosses again and again, each at the probability of its own side when "up" is 70%. */
export function longProduct(count: number): { product: number; sum: number } {
  let product = 1, sum = 0;
  for (let i = 0; i < count; i++) {
    const chance = tosses[i % tosses.length] ? 0.7 : 0.3;
    product *= chance;
    sum += Math.log(chance);
  }
  return { product, sum };
}
/** The zeros after the point, before the first other digit, of a number given by its natural logarithm. */
export const zeros = (sum: number) => Math.floor(-sum / Math.LN10);

export const COUNTS = [10, 40, 160, 640];
/** How likely `p` makes 70% of `all` tosses, against the best p: from 0 to 1. */
export const against = (all: number, p: number) => Math.exp(logOf(0.7 * all, all, p) - logOf(0.7 * all, all, 0.7));
/** The values of p at least a seventh as likely as the best one: from, to. */
export function plausible(all: number): [number, number] {
  const edge = (out: number) => {
    let inside = 0.7;
    for (let i = 0; i < 50; i++) {
      const middle = (inside + out) / 2;
      if (against(all, middle) >= 1 / 7) inside = middle;
      else out = middle;
    }
    return inside;
  };
  return [edge(1e-9), edge(1 - 1e-9)];
}

export const FLIPPERS = flippers.counts.flatMap(([value, count]) => Array<number>(count).fill(value));
export const bellAt = (x: number, center: number, spread: number) => Math.exp((-0.5 * (x - center) ** 2) / spread ** 2) / (spread * Math.sqrt(2 * Math.PI));
/** The mean, over the penguins, of the logarithm of the bell's height at their flipper. */
export const fit = (center: number, spread: number) => FLIPPERS.reduce((sum, x) => sum + Math.log(bellAt(x, center, spread)), 0) / FLIPPERS.length;

export const FEW = { three: [3, 3], thirty: [21, 30], hundreds: [210, 300] } as const;
export type FewName = keyof typeof FEW;
/** The best probability once `extra` imaginary tosses a side are added. */
export const withExtra = (name: FewName, extra: number) => (FEW[name][0] + extra) / (FEW[name][1] + 2 * extra);
