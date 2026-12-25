// Real penguins, and the same penguins in worlds where the species of some is drawn again with a coin: the more the
// coin decides, the less the measures say. All the draws come from one seed. Pure.
import file from "./data/penguins.json" with { type: "json" };
import { bestCut, type Cut, type Row } from "./methods.ts";
import { type MethodName, NAMES, random } from "./samples.ts";

/** Flipper and bill, in mm. */
export const PENGUINS: Row[] = file.flipper.map((flipper, i) => [flipper, file.bill[i]]);
/** 0 Adelie, 1 Gentoo: in the file the Adelie come first. */
export const SPECIES = PENGUINS.map((_, i) => Number(i >= file.adelie));
/** Penguins in a hundred whose species the coin decides. */
export const SHARES = Array.from({ length: 21 }, (_, i) => 5 * i);
export const DRAWS = 60, NEW = 55;

const draw = random(1);
function shuffled(): number[] {
  const tickets = PENGUINS.map(draw);
  return tickets.map((_, i) => i).sort((a, b) => tickets[a] - tickets[b]);
}
export interface Draw {
  /** The species each penguin gets if the coin decides, and who is reached first as the share grows. */
  coins: number[];
  turn: number[];
  /** 55 penguins set aside, the 219 the methods learn from, and the known one most like each of the 55. */
  fresh: number[];
  known: number[];
  twin: number[];
}
/** The most alike: the shortest distance, with both measures on a common scale (from the penguins known). */
function twins(fresh: readonly number[], known: readonly number[]): number[] {
  const scale = [0, 1].map((column) => {
    const values = known.map((i) => PENGUINS[i][column]), middle = values.reduce((a, b) => a + b, 0) / values.length;
    return values.reduce((total, value) => total + (value - middle) ** 2, 0) / values.length;
  });
  const far = (a: number, b: number) => scale.reduce((total, variance, column) => total + (PENGUINS[a][column] - PENGUINS[b][column]) ** 2 / variance, 0);
  return fresh.map((i) => known.reduce((best, j) => (far(i, j) < far(i, best) ? j : best)));
}
export const RUNS: Draw[] = Array.from({ length: DRAWS }, () => {
  const coins = PENGUINS.map(() => Number(draw() < 0.5)), turn = shuffled(), order = shuffled(), fresh = order.slice(0, NEW), known = order.slice(NEW);
  return { coins, turn, fresh, known, twin: twins(fresh, known) };
});
/** Every penguin's species in a world where the coin decides `share` in a hundred. */
export function speciesIn(share: number, { coins, turn }: Draw): number[] {
  const species = [...SPECIES];
  for (const i of turn.slice(0, Math.round((share * species.length) / 100))) species[i] = coins[i];
  return species;
}
export const cutOf = (species: readonly number[], { known }: Draw): Cut => bestCut(known.map((i) => PENGUINS[i]), known.map((i) => species[i]));
/** The share of right answers on the 55 set aside, for each method, over all the draws. */
export function score(share: number): Record<MethodName, number> {
  const right: Record<MethodName, number> = { near: 0, cut: 0, common: 0, opposite: 0 };
  for (const run of RUNS) {
    const species = speciesIn(share, run), { column, at, above } = cutOf(species, run);
    const most = Number(2 * run.known.filter((i) => species[i]).length > run.known.length);
    run.fresh.forEach((i, n) => {
      const twin = species[run.twin[n]], answers: Record<MethodName, number> = { near: twin, cut: PENGUINS[i][column] > at ? above : 1 - above, common: most, opposite: 1 - twin };
      for (const name of NAMES) right[name] += Number(answers[name] === species[i]) / (NEW * DRAWS);
    });
  }
  return right;
}
