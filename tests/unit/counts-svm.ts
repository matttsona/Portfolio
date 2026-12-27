// The counts of the lesson "Il margine più largo: SVM" that take too long for a unit test: a thousand draws of the penguins,
// and a second thousand to see how much a number moves. Run it after a change of the lesson's samples.ts or penguins:
// node tests/unit/counts-svm.ts (about ten minutes). It writes the JSON beside it.
import { writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { anyBorder, type Border, type Cases, draw, generator, logistic, lowest, mean, mistakes, PRICES, rescale, SEX, SPECIES, unequal, validate, widest, widthOf } from "../../src/contents/learn/lessons/svm/samples.ts";

const DRAWS = 1000, CLOSE = 1e-5;
const seeds = (from: number, n = DRAWS) => Array.from({ length: n }, (_, i) => from + i);
const at = (values: number[], q: number) => [...values].sort((a, b) => a - b)[Math.round(q * (values.length - 1))];
const spread = (values: number[]) => [0.1, 0.5, 0.9].map((q) => Number(at(values, q).toPrecision(5)));
const column = (rows: number[][], j: number) => rows.map((row) => row[j]);
const middle = (values: number[]) => Number(mean(values).toFixed(3));

/** Twenty penguins of two species: the widest street against a border drawn among those that make no mistake. */
function streets(from: number, n: number) {
  const rows: number[][] = [];
  for (const seed of seeds(from)) {
    const { seen, rest } = draw(SPECIES, n, seed), any = anyBorder(seen, generator(seed + 500_000));
    if (any) rows.push([mistakes(widest(seen, Infinity, CLOSE), rest), mistakes(any, rest)]);
  }
  return { n, separable: rows.length, widest: [middle(column(rows, 0)), ...spread(column(rows, 0))], any: [middle(column(rows, 1)), ...spread(column(rows, 1))], wins: rows.filter(([a, b]) => a < b).length, ties: rows.filter(([a, b]) => a === b).length };
}

const svm = (cases: Cases, price: number): Border => widest(cases, price, CLOSE), curve = (cases: Cases, price: number): Border => logistic(cases, 1 / price);
/** The sex of a hundred penguins: the straight SVM and the logistic regression, the same thirteen settings, chosen again in each draw. */
function race(from: number) {
  const rows: number[][] = [], every: number[][] = [], hold: number[][] = [];
  for (const seed of seeds(from)) {
    const cases = draw(SEX, 100, seed), { seen, rest } = rescale(cases.seen, cases.rest), a = lowest(validate(cases.seen, svm)), b = lowest(validate(cases.seen, curve));
    const all = PRICES.map((price) => widest(seen, price, CLOSE));
    every.push(all.map((street) => mistakes(street, rest)));
    hold.push(all.map(({ push }) => push.filter(Boolean).length));
    rows.push([every.at(-1)![a], mistakes(curve(seen, PRICES[b]), rest), PRICES[a], PRICES[b], hold.at(-1)![a], widthOf(all[a])]);
  }
  return {
    svm: spread(column(rows, 0)), logistic: spread(column(rows, 1)), means: [middle(column(rows, 0)), middle(column(rows, 1))], svmWins: rows.filter(([a, b]) => a < b).length, logisticWins: rows.filter(([a, b]) => a > b).length,
    /** Between the two on the same draw, and between two draws of the same one. */
    apart: middle(rows.map(([a, b]) => Math.abs(a - b))), draw: middle(rows.slice(1).map((row, i) => Math.abs(row[0] - rows[i][0]))),
    price: spread(column(rows, 2)), logisticPrice: spread(column(rows, 3)), hold: spread(column(rows, 4)),
    every: PRICES.map((price, k) => ({ price, mistakes: spread(column(every, k)), hold: spread(column(hold, k)) })),
  };
}

/** The bill in centimetres and the mass in kilograms, against the common scale: with the price fixed, and chosen by validation. */
function units(from: number) {
  const raw = (seen: Cases, rest: Cases) => {
    const centre = [0, 1].map((j) => mean(seen.x.map((row) => row[j]))), write = ({ x, y }: Cases) => ({ x: x.map(([mass, depth]) => [(mass - centre[0]) / 1000, (depth - centre[1]) / 10]), y });
    return { seen: write(seen), rest: write(rest) };
  };
  const rows = seeds(from).map((seed) => {
    const { seen, rest } = draw(SEX, 100, seed);
    return [raw, rescale].flatMap((scale) => {
      const on = scale(seen, rest), chosen = PRICES[lowest(validate(seen, svm, PRICES, scale))];
      return [mistakes(svm(on.seen, 0.1), on.rest), mistakes(svm(on.seen, chosen), on.rest), chosen];
    });
  });
  return { rawFixed: spread(column(rows, 0)), rawChosen: spread(column(rows, 1)), rawPrice: spread(column(rows, 2)), fixed: spread(column(rows, 3)), chosen: spread(column(rows, 4)) };
}

/** Ninety females and ten males: how many of the new ones of each sex are recognised, in percent, with one price and with a price nine times as high for the ten. */
function few(from: number) {
  const rows = seeds(from).map((seed) => {
    const drawn = unequal(seed), { seen, rest } = rescale(drawn.seen, drawn.rest), of = (side: number): Cases => ({ x: rest.x.filter((_, i) => rest.y[i] === side), y: rest.y.filter((value) => value === side) }), males = of(1), females = of(-1);
    return [1, 9].flatMap((times) => {
      const border = widest(seen, seen.y.map((side) => (side > 0 ? times : 1)), CLOSE);
      return [males, females].map((cases) => 100 * (1 - mistakes(border, cases) / cases.y.length));
    });
  });
  return { males: middle(column(rows, 0)), females: middle(column(rows, 1)), malesWeighted: middle(column(rows, 2)), femalesWeighted: middle(column(rows, 3)) };
}

const all = [1, 1 + DRAWS].map((from) => ({ streets: [12, 20, 40].map((n) => streets(from, n)), race: race(from), units: units(from), few: few(from) }));
writeFileSync(resolve(import.meta.dirname, "counts-svm.json"), `${JSON.stringify({ all }, null, 1)}\n`);
