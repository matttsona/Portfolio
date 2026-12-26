// The counts of the lesson "Frenare un modello: ridge e lasso" that take too long for a unit test: a thousand draws of the
// days, and a second thousand to see how much a number moves. Run it after a change of the lesson's model.ts, samples.ts
// or days: node tests/unit/counts-ridge-e-lasso.ts (about ten minutes). It writes the JSON beside it.
import { writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { ALL, COLUMN, draw, DRAWS as TWENTY, DRY, first, judge, kept, learn, lowest, only, POWERS, type Price, scaled, scalesOf, settle, SOFT, STRENGTHS, TEN, THIRTY, validate } from "../../src/contents/learn/lessons/ridge-e-lasso/samples.ts";

const DRAWS = 1000;
const sorted = (values: number[]) => [...values].sort((a, b) => a - b);
/** The value with a part `q` of the others below it. */
const at = (values: number[], q: number) => Number(sorted(values)[Math.round(q * (values.length - 1))].toPrecision(5));
const spread = (values: number[]) => [0.1, 0.5, 0.9].map((q) => at(values, q));
const seeds = (from: number, n: number) => Array.from({ length: n }, (_, i) => from + i);
const column = <T>(rows: T[][], j: number) => rows.map((row) => row[j]);

function curve(from: number) {
  const degrees: number[][][] = [], soft: number[][][] = [], chosen: number[] = [], strengths: number[] = [], honest: number[] = [];
  for (const seed of seeds(from, DRAWS)) {
    const { seen, rest } = draw(DRY, TEN, seed), look = (fit: ReturnType<typeof learn>, n = POWERS) => [judge(fit, first(seen, n)), judge(fit, first(rest, n)), Math.max(...fit.w.map(Math.abs))];
    degrees.push(Array.from({ length: POWERS }, (_, k) => look(learn(first(seen, k + 1), "squares", 0), k + 1)));
    soft.push(SOFT.map((strength) => look(learn(seen, "squares", strength))));
    const k = lowest(validate(seen, "squares", SOFT, TEN));
    chosen.push(soft.at(-1)![k][1]);
    strengths.push(SOFT[k]);
    // The number of columns chosen in the same way. (Up to eight: they already go through the nine days left.)
    const errors = Array.from({ length: POWERS - 1 }, (_, k) => validate(first(seen, k + 1), "squares", [0], TEN)[0]);
    honest.push(degrees.at(-1)![lowest(errors)][1]);
  }
  const medians = (rows: number[][][]) => rows[0].map((_, k) => [0, 1, 2].map((what) => at(rows.map((row) => row[k][what]), 0.5)));
  return { degrees: medians(degrees), soft: medians(soft), chosen: spread(chosen), strength: at(strengths, 0.5), honest: spread(honest), brakeWins: chosen.filter((error, i) => error < honest[i]).length };
}

function race(days: number, from: number, draws = DRAWS) {
  const rows: number[][] = [], kept = ALL.x.map(() => 0), strengths: number[][] = [], count: number[] = [];
  for (const seed of seeds(from, draws)) {
    const { seen, rest } = draw(ALL, days, seed), warm = [COLUMN.mean];
    const fits = (["squares", "absolutes"] as Price[]).map((price) => {
      const strength = STRENGTHS[lowest(validate(seen, price))];
      return { strength, fit: learn(seen, price, strength) };
    });
    fits[1].fit.w.forEach((w, j) => w && kept[j]++);
    count.push(fits[1].fit.w.filter(Boolean).length);
    strengths.push(fits.map(({ strength }) => strength));
    rows.push([judge(learn(only(seen, warm), "squares", 0), only(rest, warm)), judge(learn(seen, "squares", 0), rest), ...fits.map(({ fit }) => judge(fit, rest))]);
  }
  const wins = (a: number, b: number) => rows.filter((row) => row[a] < row[b]).length;
  return {
    days, draws, temperature: spread(column(rows, 0)), plain: spread(column(rows, 1)), ridge: spread(column(rows, 2)), lasso: spread(column(rows, 3)),
    ridgeBeatsPlain: wins(2, 1), lassoBeatsPlain: wins(3, 1), ridgeBeatsLasso: wins(2, 3), plainBeatsTemperature: wins(1, 0), ridgeBeatsTemperature: wins(2, 0), lassoBeatsTemperature: wins(3, 0),
    /** Between the two on the same draw, and between two draws of the same one. */
    apart: at(rows.map((row) => Math.abs(row[2] - row[3])), 0.5), draw: at(rows.slice(1).map((row, i) => Math.abs(row[2] - rows[i][2])), 0.5),
    strength: [0, 1].map((j) => at(column(strengths, j), 0.5)), count: spread(count), kept,
  };
}

/** Two columns that say nearly the same thing: which ones keep a weight, in each draw. */
function pairs(from: number, columns: readonly number[], strength: number, squared = 0) {
  const kept = { both: 0, first: 0, second: 0, none: 0 };
  for (const seed of seeds(from, DRAWS)) {
    const { x, y } = only(draw(ALL, THIRTY, seed).seen, columns), middle = y.reduce((sum, v) => sum + v, 0) / y.length;
    const [a, b] = settle(scaled(x, scalesOf(x)), y.map((v) => v - middle), strength, squared);
    kept[a ? (b ? "both" : "first") : b ? "second" : "none"]++;
  }
  return kept;
}
/** The same for the highest and the mean temperature, with the errors on the other days; the last two with the strength chosen by validation. */
function twins(from: number, strength: number) {
  const columns = [COLUMN.highest, COLUMN.mean], rows: number[][] = [], none = [0, 0];
  for (const seed of seeds(from, DRAWS)) {
    const { seen, rest } = draw(ALL, THIRTY, seed), a = only(seen, columns), b = only(rest, columns), fits = [learn(a, "squares", 0), learn(a, "squares", strength), learn(a, "absolutes", strength)];
    const chosen = (["squares", "absolutes"] as Price[]).map((price, i) => {
      const best = STRENGTHS[lowest(validate(a, price))];
      if (!best) none[i]++;
      return learn(a, price, best);
    });
    rows.push([...fits.flatMap(({ w }) => w), ...[...fits, ...chosen].map((fit) => judge(fit, b))]);
  }
  return { spread: rows[0].map((_, j) => spread(column(rows, j))), onlyHighest: rows.filter((row) => row[4] && !row[5]).length, onlyMean: rows.filter((row) => !row[4] && row[5]).length, opposite: rows.filter((row) => row[0] * row[1] < 0).length, none };
}
/** Fifty more batches of twenty draws: the different sets of columns, and how many columns are there every time. */
function batches(days: number) {
  const all = seeds(1, 50).map((batch) => kept(days, 1 + batch * TWENTY));
  return { days, sets: sorted(all.map((rows) => new Set(rows.map((row) => row.join())).size)), always: sorted(all.map((rows) => rows[0].filter((_, j) => rows.every((row) => row[j])).length)) };
}
/** On how many columns two draws do not agree, on average: with no day in common, and drawn freely. */
function unlike(days: number, draws = 600) {
  const columns = (seen: typeof ALL) => learn(seen, "absolutes", (50 * days) / THIRTY).w.map((w) => w !== 0);
  const differ = (a: boolean[], b: boolean[]) => a.filter((value, j) => value !== b[j]).length, sums = [0, 0];
  for (const seed of seeds(1, draws)) {
    const { seen, rest } = draw(ALL, days, seed), one = columns(seen);
    sums[0] += differ(one, columns(draw(rest, days, seed).seen));
    sums[1] += differ(one, columns(draw(ALL, days, seed + draws).seen));
  }
  const [apart, free] = sums.map((sum) => Number((sum / draws).toFixed(3)));
  return { days, apart, free };
}

const all = [1, 1 + DRAWS].map((from) => ({
  curve: curve(from),
  thirty: race(THIRTY, from),
  rain: { lasso: pairs(from, [COLUMN.rain, COLUMN.hours], 50), elastic: pairs(from, [COLUMN.rain, COLUMN.hours], 50, 50) },
  twins: twins(from, 20),
  temperatures: pairs(from, [COLUMN.highest, COLUMN.mean], 50),
}));
const more = [60, 100, 250].map((days) => race(days, 1, 300));
writeFileSync(resolve(import.meta.dirname, "counts-ridge-e-lasso.json"), `${JSON.stringify({ all, more, batches: [THIRTY, 200].map(batches), unlike: [THIRTY, 176].map((days) => unlike(days)) }, null, 1)}\n`);
