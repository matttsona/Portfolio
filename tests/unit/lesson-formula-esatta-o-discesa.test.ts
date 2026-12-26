// The lesson "Formula esatta o discesa?": its algorithms, and the numbers in its two texts against the code. The counts of
// the race that take minutes are in counts-formula-esatta-o-discesa.json, written by the program beside it: here a part is done
// again. (Times are measured, not counted: the texts say when and on what.)
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { test } from "node:test";
import whole from "../../src/contents/learn/lessons/gradient-boosting/data/days.json" with { type: "json" };
import days from "../../src/contents/learn/lessons/formula-esatta-o-discesa/data/days.json" with { type: "json" };
import { addRow, atRightAngles, byFormula, eliminate, emptySums, goBack, remember, solve, step, turned } from "../../src/contents/learn/lessons/formula-esatta-o-discesa/model.ts";
import { racing, type Run, WAYS } from "../../src/contents/learn/lessons/formula-esatta-o-discesa/race.ts";
import { after, answerAt, arrival, ASKED, atWork, BATCH, bell, conditionOf, DAYS, descending, draw, DRAWS, type Kind, middle, NEAR, onNewRows, type Rule, settingsOf, SIX, sixRows, SIZES, stepsTo, sumsKept, twins, valley, workOfAngles, workOfFormula, workOfRemembering, workOfSolving, workOfStep, workOfSums } from "../../src/contents/learn/lessons/formula-esatta-o-discesa/samples.ts";
import counts from "./counts-formula-esatta-o-discesa.json" with { type: "json" };

const raw = (locale: string) => readFileSync(resolve(import.meta.dirname, `../../src/contents/learn/lessons/formula-esatta-o-discesa/${locale}.mdx`), "utf-8");
const textOf = (locale: string) => raw(locale).replace(/<\/?(Term|Concept)[^>]*>/g, "").replace(/\s+/g, " ").replaceAll("’", "'");
const TEXT = { it: textOf("it"), en: textOf("en") };
function said(it: string[], en: string[]): void {
  for (const [locale, phrases] of [["it", it], ["en", en]] as const) for (const phrase of phrases) assert.ok(TEXT[locale].includes(phrase), `${locale}.mdx does not say "${phrase}"`);
}
const near = (a: number, b: number, within = 1e-9) => assert.ok(Math.abs(a - b) <= within, `${a} is not ${b}`);
const sum = (all: readonly number[]) => all.reduce((total, one) => total + one, 0);
const mean = (all: readonly number[]) => sum(all) / all.length;

test("the six days: the two equations, and the steps to a tenth", () => {
  const column = sixRows.map(([, x]) => x), weights = byFormula(sixRows, SIX.y);
  near(sum(column), 0);
  near(sum(column.map((x) => x * x)), 5.2);
  near(sum(column.map((x, i) => x * SIX.y[i])), 41.6);
  assert.equal(sum(SIX.y), 108);
  near(weights[0], 18);
  near(weights[1], 8);
  near(answerAt(ASKED, weights), 24.4);
  // The step by its own words: −2 × the sum of residual × column, divided by the rows, times the rate.
  near(after(1)[0], (0.3 * 2 * 108) / 6);
  near(after(1)[1], (0.3 * 2 * 41.6) / 6);
  const gap = (steps: number) => 24.4 - answerAt(ASKED, after(steps));
  assert.ok(gap(6) >= NEAR && gap(7) < NEAR);
  assert.equal(gap(7).toFixed(3), "0.067");
  assert.deepEqual([workOfFormula(6, 2), workOfStep(6, 2)], [36, 26]);
  said(["diventa −1,6, −0,6, −0,1, 0,3, 0,7, 1,3. La somma di questi numeri è 0, la somma dei quadrati 5,2. Le bici sommate fanno 108.", "41,6. Le equazioni sono due", "18 + 8 × 0,8 = 24,4", "Sono 7: la differenza è 0,067. Costano 7 × 26 = 182 moltiplicazioni, contro le 36"],
    ["it becomes −1.6, −0.6, −0.1, 0.3, 0.7, 1.3. The sum of these numbers is 0, the sum of their squares 5.2. The bikes add up to 108.", "make 41.6. There are two equations", "18 + 8 × 0.8 = 24.4", "It is 7: the difference is 0.067. They cost 7 × 26 = 182 multiplications, against the 36"]);
});

test("the work: the laws against the products counted one by one", () => {
  // (The loops of model.ts, with a counter in the place of each product: tests of its own code are below, and a second program counts too.)
  for (const [n, d] of [[6, 2], [20, 3], [12, 7], [40, 20]]) {
    let sums = 0, solving = 0, full = 0, angles = 0;
    for (let i = 0; i < n; i++) for (let j = 0; j < d; j++) sums += 1 + (d - j);
    for (let p = 0; p < d - 1; p++) for (let i = p + 1; i < d; i++) solving += 1 + (d - i) + 1;
    for (let i = d - 1; i >= 0; i--) solving += d - i - 1 + 1;
    for (let i = 0; i < n; i++) full += 2 * d;
    full += d;
    for (let j = 0; j < d; j++) angles += n + n + (d - j - 1) * 2 * n + 2 * n;
    for (let i = d - 1; i >= 0; i--) angles += d - i - 1 + 1;
    assert.deepEqual([workOfSums(n, d), workOfSolving(d), workOfStep(n, d), workOfAngles(n, d)], [sums, solving, full, angles]);
  }
  assert.deepEqual([sumsKept(3), sumsKept(20), sumsKept(500)], [9, 230, 125_750]);
  const ratio = (n: number, d: number) => workOfFormula(n, d) / workOfStep(n, d);
  assert.deepEqual([ratio(1e6, 100), ratio(1e7, 100), ratio(1e6, 200), ratio(1e6, 500)].map(Math.round), [26, 26, 51, 126]);
  assert.deepEqual([workOfFormula(2000, 500), workOfSums(2000, 500), workOfAngles(2000, 500)].map((work) => Math.round(work / 1e6)), [273, 252, 503]);
  assert.deepEqual([BATCH, workOfStep(BATCH, 500), (BATCH + 2) * 500, workOfStep(2000, 500)], [32, 32_500, 17_000, 2_000_500]);
  assert.equal(Math.round((8 * sumsKept(100_000)) / 1e9), 40);
  assert.equal(Math.round((8 * sumsKept(200_000)) / 1e9), 160);
  assert.equal(Math.round((8 * sumsKept(100)) / 1e3), 41);
  said(["È 500: la formula costa come 126 passi. Con 200 costa come 51.", "La formula costava come 26 passi, e continua a costare come 26 passi", "20 × 21 / 2 = 210, più 20 con le risposte: 230", "5 miliardi di numeri, 40 GB", "la tabella è di 80 GB, le somme di 41 kB", "20 miliardi di numeri: 160 GB",
    "273 milioni di prodotti, di cui 252 per le somme. In memoria O(colonne²): 125.750 numeri", "circa il doppio delle somme: 503 milioni", "2 milioni di prodotti", "con 32 righe, 32.500 prodotti", "17.000 numeri"],
    ["It is 500: the formula costs as much as 126 steps. With 200 it costs as much as 51.", "The formula cost as much as 26 steps, and it still costs as much as 26 steps", "20 × 21 / 2 = 210, plus 20 with the answers: 230", "5 billion numbers, 40 GB", "the table is 80 GB, the sums 41 kB", "20 billion numbers: 160 GB",
      "273 million products, 252 of them for the sums. In memory O(columns²): 125,750 numbers", "about twice the sums: 503 million", "2 million products", "with 32 rows, 32,500 products", "17,000 numbers"]);
});

test("the ways that end at the same weights", () => {
  const table = draw("alike", 300, 6, 5), exact = byFormula(table.rows, table.y);
  // The slopes at the bottom are zero: the residuals add up to nothing along every column.
  for (let j = 0; j < 6; j++) near(sum(table.rows.map((row, i) => row[j] * (table.y[i] - sum(row.map((x, k) => x * exact[k]))))), 0, 1e-8);
  atRightAngles(turned(table.rows), table.y).forEach((weight, j) => near(weight, exact[j], 1e-10));
  let steps = 0;
  for (const weights of remember(table.rows, table.y)) if (++steps === 6) {
    weights.forEach((weight, j) => near(weight, exact[j], 1e-8));
    break;
  }
  const weights = exact.map(() => 0);
  for (let t = 0; t < 2000; t++) step(table.rows, table.y, weights, 0.1);
  weights.forEach((weight, j) => near(weight, exact[j], 1e-9));
  // Rows added in pieces, and thrown away, make the same sums.
  const sums = emptySums(6);
  for (const from of [200, 0, 100]) for (let i = from; i < from + 100; i++) addRow(sums, table.rows[i], table.y[i]);
  solve(sums).forEach((weight, j) => near(weight, exact[j], 1e-10));
});

test("the days of Seoul: the same as in the other lesson, their weights, and the common scale", () => {
  assert.deepEqual(days.rows, whole.rows.map((row) => [row[1], row[3], Math.round((row[8] as number) / 100 + 1e-7) / 10]));
  assert.equal(days.sha256, whole.sha256);
  assert.equal(DAYS.rows.length, 352);
  const moments = [...atWork()], last = moments.at(-1)!, exact = byFormula(DAYS.rows, DAYS.y);
  assert.deepEqual(moments.map(({ kind, at }) => `${kind} ${at}`), ["day 1", "day 2", "day 3", "days 10", "days 100", "days 352", "eliminate 0", "eliminate 1", "back 2", "back 1", "back 0"]);
  assert.deepEqual(last.weights, exact);
  assert.deepEqual(exact.map((weight) => weight.toFixed(2)), ["3.86", "0.42", "0.60"]);
  // Raw and scaled: steps until every weight has three right digits, at the best rate to two figures.
  const scaled = turned(DAYS.rows).map((column, j) => {
    const middle = mean(column), spread = Math.sqrt(mean(column.map((x) => (x - middle) ** 2)));
    return j ? column.map((x) => (x - middle) / spread) : column;
  });
  const stepsAt = (rows: number[][], rate: number) => {
    const best = byFormula(rows, DAYS.y), weights = [0, 0, 0];
    for (let t = 1; t < 20_000; t++) {
      step(rows, DAYS.y, weights, rate);
      if (weights.every((weight, j) => Math.abs(weight / best[j] - 1) <= 1e-3)) return t;
    }
    return Infinity;
  };
  assert.equal(stepsAt(DAYS.rows, 0.002), 7339);
  assert.equal(stepsAt(turned(scaled), 0.5), 12);
  // The largest and the smallest stretch, by trying: the largest slope of the sums, and that of what is left.
  const stretch = (rows: number[][]) => {
    const sums = emptySums(3);
    rows.forEach((row) => addRow(sums, row, 0));
    const pairs = sums.pairs.map((line, j) => line.map((_, k) => sums.pairs[Math.min(j, k)][Math.max(j, k)]));
    const biggest = (matrix: number[][]) => {
      let way = [1, 0.7, 0.4], size = 0;
      for (let t = 0; t < 3000; t++) {
        const next = matrix.map((line) => sum(line.map((value, k) => value * way[k])));
        size = Math.hypot(...next);
        way = next.map((value) => value / size);
      }
      return size;
    };
    const most = biggest(pairs), least = most - biggest(pairs.map((line, j) => line.map((value, k) => (j === k ? most : 0) - value)));
    return Math.sqrt(most / least);
  };
  assert.equal(stretch(DAYS.rows).toFixed(0), "46");
  assert.equal(stretch(turned(scaled)).toFixed(1), "1.9");
  said(["Ecco 352 giorni veri", "il condizionamento è 46", "la discesa fa 7339 passi", "il condizionamento è 1,9, e i passi sono 12"], ["Here are 352 real days", "the condition number is 46", "the descent takes 7,339 steps", "the condition number is 1.9 and the steps are 12"]);
});

test("two columns that look alike: the digits, and the steps worked out against the steps taken", () => {
  for (const [far, unit] of [[1, 1], [0.1, 1], [0.01, 1], [1, 10], [1, 100]]) for (const seed of [1, 2, 3]) {
    const table = twins(far, unit, seed), sums = emptySums(2);
    table.rows.forEach((row, i) => addRow(sums, row, table.y[i]));
    const [[aa, ab], [, bb]] = sums.pairs, [ay, by] = sums.answers, most = (aa + bb) / 2 + Math.hypot((aa - bb) / 2, ab), least = (aa * bb - ab * ab) / most, move = 2 / (most + least);
    near(conditionOf(table.rows) / Math.sqrt(most / least), 1, 1e-6);
    let a = 0, b = 0, steps = 0;
    while (Math.abs(a / table.right[0] - 1) > 1e-3 || Math.abs(b / table.right[1] - 1) > 1e-3) {
      [a, b] = [a - move * (aa * a + ab * b - ay), b - move * (ab * a + bb * b - by)];
      steps++;
    }
    assert.equal(stepsTo(3, table), steps);
  }
  assert.equal(DRAWS, 101);
  for (const [far, condition, sums, angles, steps] of [[1, 2.6, 15, 15, 23], [0.1, 20, 13, 15, 1430], [0.01, 200, 11, 14, 142_000], [0.0001, 20_000, 7, 12, 1.4e9]] as const) {
    // Three sets of draws: the whole digits do not move.
    for (const from of [1, 1001, 2001]) {
      const now = valley(far, 1, from);
      assert.deepEqual([Math.floor(now.formula), Math.floor(now.angles)], [sums, angles], `${far} from ${from}`);
    }
    const now = valley(far, 1), short = (value: number, like: number) => Number(value.toPrecision(String(like).replace(/\.|0+$/g, "").length));
    assert.deepEqual([short(now.condition, condition), short(now.steps, steps)], [condition, steps]);
  }
  said(["| 1 | 2,6 | 15 | 15 | 23 |", "| 0,1 | 20 | 13 | 15 | 1430 |", "| 0,01 | 200 | 11 | 14 | 142.000 |", "| 0,0001 | 20.000 | 7 | 12 | 1,4 miliardi |"], ["| 1 | 2.6 | 15 | 15 | 23 |", "| 0.1 | 20 | 13 | 15 | 1,430 |", "| 0.01 | 200 | 11 | 14 | 142,000 |", "| 0.0001 | 20,000 | 7 | 12 | 1.4 billion |"]);
  // The same narrowness, by the unit: only the descent suffers.
  const unit = valley(1, 1000), alike = valley(0.001, 1);
  assert.ok(unit.formula > 15 && alike.formula < 10);
  assert.equal(unit.condition.toPrecision(1), "2e+3");
  assert.equal((unit.steps / 1e6).toFixed(0), "14");
  // What is left in a sum after the subtraction.
  const cells = Array.from({ length: DRAWS }, (_, i) => {
    const table = twins(1e-4, 1, i + 1), sums = emptySums(2);
    table.rows.forEach((row, k) => addRow(sums, row, table.y[k]));
    const before = sums.pairs[1][1];
    eliminate(sums, 0);
    return [before, sums.pairs[1][1]];
  });
  assert.deepEqual([middle(cells.map(([before]) => before)).toFixed(1), middle(cells.map(([, now]) => now)).toFixed(8)], ["18.8", "0.00000019"]);
  said(["Il condizionamento è circa 2000, e i passi sono 14 milioni", "in una delle somme c'era 18,8, e dopo la sottrazione resta 0,00000019: otto cifre"], ["The condition number is about 2,000, and the steps are 14 million", "one of the sums held 18.8, and after the subtraction 0.00000019 is left: eight digits"]);
  // goBack alone: a staircase of two.
  assert.deepEqual(goBack({ pairs: [[2, 1], [0, 4]], answers: [7, 12] }), [2, 3]);
});

test("the tables of the race: mean 0, deviation 1, each like the one before, and the error on new rows", () => {
  const next = bell(3), draws = Array.from({ length: 50_000 }, next);
  near(mean(draws), 0, 0.02);
  near(mean(draws.map((x) => x * x)), 1, 0.02);
  for (const [kind, like] of [["loose", 0], ["alike", 0.8]] as const) {
    const table = draw(kind, 40_000, 4, 9), columns = turned(table.rows);
    for (let j = 0; j < 4; j++) near(mean(columns[j].map((x) => x * x)), 1, 0.03);
    for (let j = 1; j < 4; j++) near(mean(columns[j].map((x, i) => x * columns[j - 1][i])), like, 0.02);
    // The error worked out on all possible rows, against the one on 40,000.
    const weights = table.truth.map((weight, j) => weight + [0.5, -0.4, 0.1, 0.3][j]);
    near(mean(table.rows.map((row, i) => (table.y[i] - sum(row.map((x, k) => x * weights[k]))) ** 2)) / onNewRows(weights, table), 1, 0.03);
  }
});

type Counted = { middle: number; least: number; most: number; missed: number; sets: number[]; first: number[] };
const race = counts.race as unknown as Record<Kind, Record<string, { rough: Counted; exact: Counted; batches: Counted; left: { least: number; middle: number }; memory: { rough: Counted; exact: Counted }; excess: number; off: number }>>;

test("the race: some draws of the counts done again on the rows", () => {
  for (const kind of ["loose", "alike"] as const) for (const shape of [SIZES.rows[0], SIZES.columns[0]]) {
    const known = race[kind][shape.join("x")];
    for (const seed of [1, 2]) {
      const table = draw(kind, shape[0], shape[1], seed), best = byFormula(table.rows, table.y);
      const count = (rule: Rule, way: "descent" | "batches") => {
        const has = arrival(rule, best, table);
        let steps = 0;
        for (const weights of descending(table, settingsOf(kind, shape, rule)[way])) if (++steps && has(weights)) return steps;
      };
      assert.equal(count("rough", "descent"), known.rough.first[seed - 1]);
      assert.equal(count("exact", "descent"), known.exact.first[seed - 1]);
      assert.equal(count("rough", "batches"), known.batches.first[seed - 1]);
    }
  }
});

test("the race: the table of the texts, in passes, and what is said of it", () => {
  const sizes = SIZES.columns, key = ([n, d]: readonly [number, number]) => `${n}x${d}`, short = (value: number) => (value < 9.95 ? Number(value.toFixed(1)) : Math.round(value));
  const line = (of: (shape: readonly [number, number]) => number) => sizes.map((shape) => short(of(shape)));
  const inPasses = (kind: Kind) => line((shape) => (race[kind][key(shape)].batches.middle * workOfStep(settingsOf(kind, shape, "rough").batches.size!, shape[1])) / workOfStep(...shape));
  const lines = [
    ["Formula", "Formula", line((shape) => workOfFormula(...shape) / workOfStep(...shape))],
    ...(["loose", "alike"] as const).flatMap((kind) => {
      const [it, en] = kind === "loose" ? ["Slegate", "Unrelated"] : ["Somiglianti", "Similar"];
      return [
        [`${it}, buono: discesa`, `${en}, good: descent`, line((shape) => race[kind][key(shape)].rough.middle)],
        [`${it}, buono: mini-batch`, `${en}, good: mini-batches`, inPasses(kind)],
        [`${it}, identico: discesa`, `${en}, identical: descent`, line((shape) => race[kind][key(shape)].exact.middle)],
      ] as const;
    }),
  ] as [string, string, number[]][];
  said(lines.map(([name, , values]) => `| ${name} | ${values.map((value) => String(value).replace(".", ",")).join(" | ")} |`), lines.map(([, name, values]) => `| ${name} | ${values.map((value) => (value > 999 ? value.toLocaleString("en") : value)).join(" | ")} |`));
  // Another hundred draws, almost the same middle: no winner in the table would change.
  for (const kind of ["loose", "alike"] as const) for (const shape of sizes) for (const what of ["rough", "exact", "batches"] as const) {
    const { middle, sets } = race[kind][key(shape)][what];
    assert.ok(sets.every((one) => Math.abs(one / middle - 1) < 0.05), `${kind} ${key(shape)} ${what}`);
  }
  // Never to the last digit, in small batches: the nearest of a hundred draws, in each of the twelve.
  for (const kind of ["loose", "alike"] as const) for (const { left } of Object.values(race[kind])) assert.ok(left.least > 20 * counts.close);
  const few = [SIZES.rows[0], SIZES.rows[2]].map((shape) => race.loose[key(shape)].batches.middle * settingsOf("loose", shape, "rough").batches.size!);
  assert.deepEqual(few, [832, 1944]);
  assert.equal(race.loose["2000x20"].off.toFixed(3), "0.018");
  const { least, most } = race.alike["2000x100"].exact, { missed } = race.alike["2000x500"].exact;
  assert.deepEqual([least, most, missed, race.alike["2000x500"].rough.missed], [660, 780, 23, 23]);
  assert.deepEqual(sizes.map((shape) => race.alike[key(shape)].memory.exact.middle), [19, 49, 106]);
  assert.ok(workOfRemembering(2000, 500, 106) < workOfFormula(2000, 500) && workOfRemembering(2000, 500, 1) - 1e6 < 1.01 * workOfStep(2000, 500));
  said(["8 giri contro 5,8", "832 righe su 1000, e 1944 su 100.000", "in media a 0,018 da quelli veri", "vanno da 660 a 780", "23 volte su 300", "in 19, 49 e 106 passi, invece di 479, 732 e 1503"],
    ["8 passes against 5.8", "832 rows out of 1,000, and 1,944 out of 100,000", "on average 0.018 away from the true ones", "they go from 660 to 780", "23 times out of 300", "in 19, 49 and 106 steps, instead of 479, 732 and 1,503"]);
});

test("why the small batches do not arrive: the few rows, and the rate that shrinks", () => {
  const { size, rate, patience } = settingsOf("loose", [2000, 20], "exact").batches as Required<ReturnType<typeof settingsOf>["batches"]>, steps = (10 * 2000) / size, left: Record<string, number[]> = {};
  for (let seed = 1; seed <= 51; seed++) {
    const table = draw("loose", 2000, 20, seed), best = byFormula(table.rows, table.y), sums = emptySums(20);
    table.rows.forEach((row, i) => addRow(sums, row, table.y[i]));
    for (const [name, slow] of [["fixed", Infinity], ["shrinking", patience]] as const) {
      const far = (weights: readonly number[]) => Math.max(...weights.map((weight, j) => Math.abs(weight - best[j])));
      let t = 0, few: number[] = [];
      for (few of descending(table, { size, rate, patience: slow })) if (++t === steps) break;
      (left[`${name}, few rows`] ??= []).push(far(few));
      // The same steps on all the rows, done on the sums.
      let all = best.map(() => 0);
      for (let t = 0; t < steps; t++) all = all.map((weight, j) => weight - ((2 * rate) / (1 + t / slow) / 2000) * (sum(all.map((other, k) => other * sums.pairs[Math.min(j, k)][Math.max(j, k)])) - sums.answers[j]));
      (left[`${name}, all rows`] ??= []).push(far(all));
    }
  }
  assert.ok(Math.max(...left["fixed, all rows"]) < 1e-6);
  assert.deepEqual([left["fixed, few rows"], left["shrinking, few rows"], left["shrinking, all rows"]].map((all) => middle(all).toPrecision(1)), ["0.5", "0.003", "0.002"]);
  said(["il peso peggiore resta a circa 0,5", "la distanza scende a 0,003", "anche su tutte le righe resterebbe 0,002"], ["the worst weight stays about 0.5 away", "the distance falls to 0.003", "even on all the rows 0.002 would be left"]);
});

test("a race run to its end gives nine runs, with their own work", () => {
  let time = 0;
  const runs: Run[] = [];
  for (const _ of racing({ now: () => (time += 5) }, { grows: "rows", kind: "loose", rule: "rough" }, 1, (run) => runs.push(run)));
  assert.deepEqual(runs.map(({ size, way }) => `${size} ${way}`), [0, 1, 2].flatMap((size) => WAYS.map((way) => `${size} ${way}`)));
  for (const { size, way, steps, work, arrived } of runs) {
    const [n, d] = SIZES.rows[size], batch = settingsOf("loose", SIZES.rows[size], "rough").batches.size!;
    assert.ok(arrived);
    assert.equal(work, way === "formula" ? workOfFormula(n, d) : steps * workOfStep(way === "descent" ? n : batch, d));
  }
});

test("the two texts have the same parts and the same Python", () => {
  const parts = (locale: string, sign: RegExp) => [...raw(locale).matchAll(sign)].map((found) => found[1]);
  for (const sign of [/<Demo id="([^"]+)"/g, /<Exercise\s+id="([^"]+)"/g, /<CodePanel demo="[^"]+" [^>]*region="([^"]+)"/g, /answer=\{([^}]+)\}/g, /^(#{2,3}) /gm, /<Library [^>]*url="([^"]+)"/g, /```python\n([^`]+)```/g, /<LessonTitle id="([^"]+)"/g, /\{ id: "([^"]+)"/g]) {
    assert.ok(parts("it", sign).length);
    assert.deepEqual(parts("it", sign), parts("en", sign));
  }
});
