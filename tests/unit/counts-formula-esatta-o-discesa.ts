// The counts of the lesson "Formula esatta o discesa?" that take too long for a unit test. Run it after a change of its
// model.ts or samples.ts: node tests/unit/counts-formula-esatta-o-discesa.ts (about ten minutes). First the rates: for each
// method, size of table, kind of columns and stopping rule, the setting that does best in the WORST of ten draws, none of
// which is in the race; they go to settings.ts of the lesson, where the race takes them. Then the race: 300 draws,
// in three sets of a hundred, to see how much the median moves. It writes the JSON beside it.
// With "race" after the name it keeps the rates there are; with "stay" it does again only the last count (half a minute).
import { readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { addRow, byFormula, emptySums, remember, solve } from "../../src/contents/learn/lessons/formula-esatta-o-discesa/model.ts";
import { arrival, CLOSE, descending, draw, type How, type Kind, LIKE, onNewRows, type Rule, RULES, SIZES, type Table, workOfStep } from "../../src/contents/learn/lessons/formula-esatta-o-discesa/samples.ts";

const file = resolve(import.meta.dirname, "../../src/contents/learn/lessons/formula-esatta-o-discesa/settings.ts");
const KINDS = Object.keys(LIKE) as Kind[], ALL = [...SIZES.rows, ...SIZES.columns], keyOf = ([rows, columns]: readonly [number, number]) => `${rows}x${columns}`;
/** Seeds of the trials, far from those of the race. */
const TRIALS = Array.from({ length: 10 }, (_, i) => 1001 + i);

/**
 * The descent that reads all the rows, on the sums: rows and columns enter its slopes only through them, so its steps are
 * the same and cost columns × columns, not rows × columns. (The unit test does some of them again on the rows.)
 */
interface Race {
  table: Table;
  best: number[];
  /** Pairs and answers divided by the rows, whole. */
  pairs: number[][];
  answers: number[];
  arrived: Record<Rule, (weights: readonly number[]) => boolean>;
}
function prepare(kind: Kind, [rows, columns]: readonly [number, number], seed: number): Race {
  const table = draw(kind, rows, columns, seed), sums = emptySums(columns);
  table.rows.forEach((row, i) => addRow(sums, row, table.y[i]));
  const pairs = sums.pairs.map((line, j) => line.map((_, k) => sums.pairs[Math.min(j, k)][Math.max(j, k)] / rows)), answers = sums.answers.map((sum) => sum / rows), best = solve(sums);
  return { table, best, pairs, answers, arrived: { rough: arrival("rough", best, table), exact: arrival("exact", best, table) } };
}
/** Steps to the end, or Infinity: past `most`, or running away. */
function fullSteps({ best, pairs, answers, arrived }: Race, rule: Rule, rate: number, most: number): number {
  const weights = best.map(() => 0), slopes = best.map(() => 0);
  for (let t = 1; t <= most; t++) {
    for (let j = 0; j < weights.length; j++) {
      let slope = -answers[j];
      const line = pairs[j];
      for (let k = 0; k < line.length; k++) slope += line[k] * weights[k];
      slopes[j] = slope;
    }
    for (let j = 0; j < weights.length; j++) weights[j] -= 2 * rate * slopes[j];
    if (!(Math.abs(weights[0]) < 1e6)) return Infinity;
    if (arrived[rule](weights)) return t;
  }
  return Infinity;
}
/** Multiplications of a descent by batches until it arrives, and the steps it took. */
function batchSteps({ table, arrived }: Pick<Race, "table" | "arrived">, how: How, most: number): number {
  let t = 0;
  for (const weights of descending(table, how)) {
    t++;
    if (!(Math.abs(weights[0]) < 1e6)) return Infinity;
    if (arrived.rough(weights)) return t;
    if (t >= most) return Infinity;
  }
  return Infinity;
}
/** How far from the formula it is after so many rounds: the weight that is furthest. */
function leftAfter({ table, best }: Pick<Race, "table" | "best">, how: How, rounds: number): number {
  let t = 0;
  const most = rounds * Math.floor(table.rows.length / how.size!);
  for (const weights of descending(table, how)) {
    if (!(Math.abs(weights[0]) < 1e6)) return Infinity;
    if (++t >= most) return Math.max(...weights.map((weight, j) => Math.abs(weight - best[j])));
  }
  return Infinity;
}
const grid = (from: number, to: number, parts: number) => Array.from({ length: (to - from) * parts + 1 }, (_, i) => Number((10 ** (from + i / parts)).toPrecision(3)));
const BATCHES = [1, 2, 4, 8, 16, 32, 64], PATIENCE = [3, 10, 30, 100, 300, 1000, 3000, Infinity];

function tune(kind: Kind, size: readonly [number, number]) {
  const races = TRIALS.map((seed) => prepare(kind, size, seed)), [rows, columns] = size;
  /** The least of the worst: a setting is left as soon as it does worse than the best so far. */
  const choose = <T>(settings: T[], costOf: (setting: T, race: Race, most: number) => number): { setting: T; worst: number } => {
    let least = { setting: settings[0], worst: Infinity };
    for (const setting of settings) {
      let worst = 0;
      for (const race of races) if ((worst = Math.max(worst, costOf(setting, race, least.worst))) >= least.worst) break;
      if (worst < least.worst) least = { setting, worst };
    }
    return least;
  };
  const full = Object.fromEntries(RULES.map((rule) => [rule, choose(grid(-2, 0, 40).reverse(), (rate, race, most) => fullSteps(race, rule, rate, Math.min(most, 20_000)))])) as Record<Rule, { setting: number; worst: number }>;
  // (A setting that needs more than 40 rounds is given up; if they all are, fewer settings are tried on ten times as many.)
  const every = BATCHES.flatMap((batch) => PATIENCE.flatMap((patience) => grid(-3.5, -0.5, 8).map((rate) => ({ size: batch, rate, patience })))), costOf = (how: { size: number }, steps: number) => steps * (2 * how.size * columns + columns);
  const few = [1, 4, 16, 64].flatMap((batch) => [300, 3000, 30_000, Infinity].flatMap((patience) => grid(-3.5, -1, 4).map((rate) => ({ size: batch, rate, patience }))));
  const within = (settings: typeof every, rounds: number) => choose(settings, (how, race, most) => costOf(how, batchSteps(race, how, Math.min(most / costOf(how, 1), (rounds * rows) / how.size))));
  let rough = within(every, 40);
  if (rough.worst === Infinity) {
    // (Then those around the best of them, as long as one is better.)
    rough = within(few, 400);
    for (let before = Infinity; rough.worst < before;) {
      before = rough.worst;
      const { size: batch, rate, patience } = rough.setting;
      rough = within([batch, batch / 2, batch * 2].flatMap((size) => [patience, patience / 3, patience * 3].flatMap((patience) => [1, 0.75, 1.33, 0.56, 1.78].map((times) => ({ size: Math.max(1, size), rate: Number((rate * times).toPrecision(3)), patience: Math.round(patience) })))), 400);
    }
  }
  // To the millionth they never get: what is chosen is the one that has come nearest after ten rounds.
  const some = [1, 8, 32, 128].flatMap((batch) => [3, 10, 30, 100, 300, 1000, 10_000, Infinity].flatMap((patience) => grid(-4, -0.5, 4).map((rate) => ({ size: batch, rate, patience }))));
  const near = choose(some, (how, race) => leftAfter(race, how, 10));
  console.log(kind, keyOf(size), JSON.stringify({ full, rough, near }));
  return { descent: { rough: full.rough.setting, exact: full.exact.setting }, batches: { rough: rough.setting, exact: near.setting } };
}
/** As one writes it in the code: { rate: 0.1, patience: Infinity }. */
const written = (value: object | number): string => (typeof value === "number" ? String(value) : `{ ${Object.entries(value).map(([name, one]) => `${name}: ${written(one)}`).join(", ")} }`);
if (!process.argv[2]) {
  const lines = KINDS.map((kind) => `  ${kind}: {\n${ALL.map((size) => `    "${keyOf(size)}": ${written(tune(kind, size))},\n`).join("")}  },\n`);
  writeFileSync(file, `// The rates of the race, chosen on other draws by tests/unit/counts-formula-esatta-o-discesa.ts, which writes this file.\nexport default {\n${lines.join("")}};\n`);
}

/** The median of all. */
const middle = (all: number[]) => all.toSorted((a, b) => a - b)[Math.floor(all.length / 2)];
const results = resolve(import.meta.dirname, "counts-formula-esatta-o-discesa.json");

// ---- The race ----

if (process.argv[2] !== "stay") {
  // (Not the ones samples.ts has read, before this run changed them.)
  const { default: tuned } = await import(`${pathToFileURL(file).href}?now`);
  /** The median of all, the least and the most, and the medians of each hundred. Those that do not arrive count as the most. */
  const summed = (all: number[]) => ({
    middle: middle(all), least: Math.min(...all), most: Math.max(...all.filter(Number.isFinite)), missed: all.filter((n) => !Number.isFinite(n)).length,
    sets: [0, 100, 200].map((from) => middle(all.slice(from, from + 100))), first: all.slice(0, 5),
  });
  const race = Object.fromEntries(KINDS.map((kind) => [kind, Object.fromEntries(ALL.map((size) => {
    const { descent, batches } = tuned[kind][keyOf(size)], out: Record<string, number[]> = { rough: [], exact: [], batches: [], left: [], memoryRough: [], memoryExact: [], excess: [], off: [] };
    for (let seed = 1; seed <= 300; seed++) {
      const now = prepare(kind, size, seed);
      for (const rule of RULES) out[rule].push(fullSteps(now, rule, descent[rule], 100_000));
      out.batches.push(batchSteps(now, batches.rough, (400 * size[0]) / batches.rough.size));
      if (seed <= 100) {
        out.left.push(leftAfter(now, batches.exact, 10));
        let t = 0, rough = 0;
        for (const weights of remember(now.table.rows, now.table.y)) {
          t++;
          if (!rough && now.arrived.rough(weights)) rough = t;
          if (now.arrived.exact(weights) || t > 5000) break;
        }
        out.memoryRough.push(rough);
        out.memoryExact.push(t);
      }
      out.excess.push(onNewRows(now.best, now.table) - 1);
      out.off.push(now.best.reduce((sum, weight, j) => sum + Math.abs(weight - now.table.truth[j]), 0) / size[1]);
    }
    const mean = (all: number[]) => all.reduce((sum, one) => sum + one, 0) / all.length;
    console.log(kind, keyOf(size), Object.fromEntries(Object.entries(out).map(([name, all]) => [name, middle(all)])));
    return [keyOf(size), { rough: summed(out.rough), exact: summed(out.exact), batches: summed(out.batches), left: { least: Math.min(...out.left), middle: middle(out.left) }, memory: { rough: summed(out.memoryRough), exact: summed(out.memoryExact) }, excess: mean(out.excess), off: mean(out.off) }];
  }))]));
  writeFileSync(results, `${JSON.stringify({ close: CLOSE, race }, null, 1)}\n`);
}

// ---- Similar columns, the good finish, and to stay there ----

/** Work, in passes, until the small batches are under the line and do not go over it again, watched for so many readings of the table. */
function toStay({ table, arrived }: Pick<Race, "table" | "arrived">, how: Required<How>, readings: number): number {
  const steps = readings * Math.floor(table.rows.length / how.size);
  let t = 0, over = 0;
  for (const weights of descending(table, how)) {
    t++;
    if (!(Math.abs(weights[0]) < 1e6)) return Infinity;
    if (!arrived.rough(weights)) over = t;
    if (t >= steps) break;
  }
  return over === t ? Infinity : ((over + 1) * workOfStep(how.size, table.truth.length)) / workOfStep(table.rows.length, table.truth.length);
}
const stay = Object.fromEntries([20, 100].map((columns) => {
  const ready = (seed: number) => prepare("alike", [2000, columns], seed), races = TRIALS.map(ready), settings = [1, 4, 16, 64].flatMap((size) => [3, 10, 30, 100, 300, 1000].flatMap((patience) => grid(-2.25, -0.5, 4).map((rate) => ({ size, rate, patience }))));
  let best = { how: settings[0], worst: Infinity };
  for (const how of settings) {
    let worst = 0;
    for (const race of races) if ((worst = Math.max(worst, toStay(race, how, 60))) >= best.worst) break;
    if (worst < best.worst) best = { how, worst };
  }
  const all = Array.from({ length: 100 }, (_, i) => toStay(ready(i + 1), best.how, 120));
  console.log("to stay", columns, JSON.stringify(best), middle(all));
  return [columns, { ...best, middle: middle(all), least: Math.min(...all), most: Math.max(...all), first: all.slice(0, 5) }];
}));
writeFileSync(results, `${JSON.stringify({ ...JSON.parse(readFileSync(results, "utf-8")), stay }, null, 1)}\n`);
