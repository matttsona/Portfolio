// What the four methods did in twenty draws, and the messages of the first draw that at least one of them got wrong.
// Pure. (Made with scikit-learn, the same methods as in the lessons about them; how: PROJECT_CONTEXT.md.)
import file from "./data/sorteggi.json" with { type: "json" };
import { mean } from "./model.ts";

export type Method = "nb" | "lr" | "knn" | "rf";
export const METHODS = file.methods as Method[];
export const DRAWS = file.draws.map(({ spam, errors, expected, cost }) => ({ spam, blocked: errors.map(([fp]) => fp), missed: errors.map(([, fn]) => fn), errors: errors.map(([fp, fn]) => fp + fn), expected, cost }));
/** The errors of a method, draw by draw. */
export const errorsOf = (method: string) => DRAWS.map(({ errors }) => errors[METHODS.indexOf(method as Method)]);
/** Those with the fewest errors: more than one in a tie. */
export const firstOf = (errors: readonly number[]) => METHODS.filter((_, m) => errors[m] === Math.min(...errors));

export const PRICES = file.costs;
/** The mean cost, for each method and price: with the threshold that suits the price, and with 50%. */
export const COSTS = METHODS.map((_, m) => PRICES.map((price, c) => ({
  fit: mean(DRAWS.map(({ cost }) => cost[m][c])),
  half: mean(DRAWS.map(({ blocked, missed }) => price * blocked[m] + missed[m])),
})));
/** The cost of never blocking anything. */
export const NEVER = mean(DRAWS.map(({ spam }) => spam));

export const MISSED = file.missed.map(({ spam, words, known, all, p }) => ({ spam: spam === 1, words, known, all, p, wrong: p.map((value) => value > 0.5 !== (spam === 1)) }));
