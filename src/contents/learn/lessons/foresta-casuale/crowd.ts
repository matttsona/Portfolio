// The crowd before the trees: voters who answer yes-or-no questions, each right a little more often than not.
import type { Random } from "./model.ts";

/** Whether each of three voters is right: the eight cases. */
export const CASES: readonly (readonly boolean[])[] = Array.from({ length: 8 }, (_, i) => [!(i & 4), !(i & 2), !(i & 1)]);
/** How often a case comes up, when each voter is right `p` times (from 0 to 1) whatever the others say. */
export const chanceOf = (rights: readonly boolean[], p: number): number => rights.reduce((product, right) => product * (right ? p : 1 - p), 1);
export const most = (rights: readonly boolean[]): boolean => 2 * rights.filter(Boolean).length > rights.length;

/** The chance that at least `need` of `n` independent voters are right. */
function atLeast(need: number, n: number, p: number): number {
  // chances[k]: k right among the voters heard so far.
  let chances = [1];
  for (let voter = 0; voter < n; voter++) {
    chances = Array.from({ length: chances.length + 1 }, (_, k) => (chances[k] ?? 0) * (1 - p) + (k ? chances[k - 1] * p : 0));
  }
  return chances.slice(Math.max(0, need)).reduce((sum, chance) => sum + chance, 0);
}
/** How often the majority of `n` voters is right, when each of them but the first copies the first with chance `copy`. */
export function majorityRight(n: number, p: number, copy = 0): number {
  const need = (n + 1) / 2, alone = (1 - copy) * p;
  return p * atLeast(need - 1, n - 1, alone + copy) + (1 - p) * atLeast(need, n - 1, alone);
}

const MANY = 1_000_000;
/** One question put to the voters: who is right, and who has copied. */
export function ask(n: number, p: number, copy: number, random: Random): { rights: boolean[]; copied: boolean[] } {
  const by = (chance: number) => random(MANY) < chance * MANY;
  const first = by(p), rights = [first], copied = [false];
  for (let voter = 1; voter < n; voter++) {
    const copies = by(copy), own = by(p);
    copied.push(copies);
    rights.push(copies ? first : own);
  }
  return { rights, copied };
}

/** The chance of being left out of n draws among n people. */
export const leftOut = (n: number): number => (1 - 1 / n) ** n;
