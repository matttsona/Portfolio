// The lesson "XGBoost, LightGBM e CatBoost": its small program, and the numbers in its two texts against the code. Two long
// jobs are saved beside it, and here a part of the first is done again: counts-xgboost-lightgbm-catboost.json (each idea alone,
// written by the program of the same name) and race-xgboost-lightgbm-catboost/race.json (the real libraries, by race.py).
// (Times are measured, not counted: the texts say when and on what.)
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { test } from "node:test";
import flats from "../../src/contents/learn/lessons/xgboost-lightgbm-catboost/data/flats.json" with { type: "json" };
import race from "../../src/contents/learn/lessons/xgboost-lightgbm-catboost/data/race.json" with { type: "json" };
import { generator, growing, leavesOf, prepare, type Progress, sampled, written } from "../../src/contents/learn/lessons/xgboost-lightgbm-catboost/grow.ts";
import { answerOf, bestCut, score, total } from "../../src/contents/learn/lessons/xgboost-lightgbm-catboost/model.ts";
import { beats, errorsOf, middle, ranked, type Table as Raced, WAYS, type Way, wins } from "../../src/contents/learn/lessons/xgboost-lightgbm-catboost/race.ts";
import { codesOf, COMING, FLATS, grouped, GROUPS, grown, LEAK, leaking, LEAVES, MEAN, PARTS, RESIDUALS, TWELVE } from "../../src/contents/learn/lessons/xgboost-lightgbm-catboost/samples.ts";
import saved from "./counts-xgboost-lightgbm-catboost.json" with { type: "json" };
import { DRAWS, IDEAS, ideasOf, measure, type Name, partsOf, type Result, tableOf } from "./counts-xgboost-lightgbm-catboost.ts";
import { attempts, chosen, forPage, results } from "./race-xgboost-lightgbm-catboost/page.ts";

const raw = (locale: string) => readFileSync(resolve(import.meta.dirname, `../../src/contents/learn/lessons/xgboost-lightgbm-catboost/${locale}.mdx`), "utf-8");
const textOf = (locale: string) => raw(locale).replace(/<\/?(Term|Concept)[^>]*>/g, "").replace(/\s+/g, " ").replaceAll("’", "'");
const TEXT = { it: textOf("it"), en: textOf("en") };
function said(it: string[], en: string[]): void {
  for (const [locale, phrases] of [["it", it], ["en", en]] as const) for (const phrase of phrases) assert.ok(TEXT[locale].includes(phrase), `${locale}.mdx does not say "${phrase}"`);
}
const near = (a: number, b: number, within = 1e-9) => assert.ok(Math.abs(a - b) <= within, `${a} is not ${b}`);
const sum = (all: readonly number[]) => all.reduce((total, one) => total + one, 0);
const mean = (all: readonly number[]) => sum(all) / all.length;

const it = (value: number, digits = 0) => value.toLocaleString("it-IT", { minimumFractionDigits: digits, maximumFractionDigits: digits, useGrouping: false }).replace("-", "−");
const en = (value: number, digits = 0) => value.toLocaleString("en-GB", { minimumFractionDigits: digits, maximumFractionDigits: digits, useGrouping: false }).replace("-", "−");
/** The same row of a table in both texts. */
const row = (names: [string, string], ...cells: ((write: typeof it) => string)[]) => said([`| ${names[0]} | ${cells.map((cell) => cell(it)).join(" | ")} |`], [`| ${names[1]} | ${cells.map((cell) => cell(en)).join(" | ")} |`]);

test("the two tables: rows, names, what is missing", () => {
  const { columns, rows, names } = tableOf("rent"), missing = (name: string) => rows.filter((line) => line[columns.indexOf(name)] === null).length;
  assert.deepEqual([rows.length, columns.length - 1, Object.keys(names!).length, names!.city.length, missing("extras"), tableOf("plant").rows.length, tableOf("plant").columns.length - 1], [9630, 10, 4, 1757, 3387, 9527, 4]);
  // The page has the first 2000 flats, and nothing that says where or whose they are.
  const called = (line: (number | null)[], of: Record<string, string[]>) => line.map((value, k) => of[columns[k]]?.[value!] ?? value).join();
  assert.equal(flats.rows.length, 2000);
  flats.rows.forEach((line, i) => assert.equal(called(line, flats.names), called(rows[i], names!)));
  assert.deepEqual(columns, ["m2", "bedrooms", "bathrooms", "extras", "cats", "dogs", "photo", "site", "state", "city", "rent"]);
  said(["9630 annunci di affitto, con dieci colonne: quattro sono nomi, e una è la città, con 1757 valori", "9527 ore", "In 3387 annunci manca"], ["9,630 rent adverts, with ten columns: four are names, and one is the city, with 1,757 different values", "9,527 hours", "In 3,387 adverts"]);
});

test("the twelve flats of Dallas, in the data and by hand", () => {
  const dallas = flats.names.city.indexOf("Dallas, TX"), real = flats.rows.filter((line) => line[9] === dallas);
  TWELVE.m2.forEach((m2, i) => assert.ok(real.some((line) => Math.round(line[0]!) === m2 && Math.round(line[10]! / 100) === TWELVE.rent[i]), `${m2} m²`));
  assert.equal(MEAN, 12);
  assert.equal(total(RESIDUALS), 0);
  const gains = GROUPS.map((groups) => grouped(groups).best.gain.toFixed(1));
  assert.deepEqual(gains, ["108.0", "121.5", "113.8", "153.6", "153.6"]);
  assert.deepEqual([grouped(12).cut, grouped(6).cut, grouped(12).cuts.length], [98, 98, 11]);
  // By trying every cut on the flats themselves.
  const squares = (all: number[]) => sum(all.map((one) => (one - mean(all)) ** 2)), falls = TWELVE.rent.slice(1).map((_, i) => squares(TWELVE.rent) - squares(TWELVE.rent.slice(0, i + 1)) - squares(TWELVE.rent.slice(i + 1)));
  near(Math.max(...falls), grouped(12).best.gain);
  assert.deepEqual(LEAVES, [{ count: 10, sum: -16 }, { count: 2, sum: 16 }]);
});

test("the price: a mean with some flats at zero, and the exercise", () => {
  const [many, few] = LEAVES;
  near(answerOf(few.sum, few.count, 0), 8);
  near(answerOf(many.sum, many.count, 10), -0.8);
  near(answerOf(few.sum, few.count, 10), 8 / 6);
  // The answer that costs least, when the price is on its square: found by trying.
  const cost = (answer: number) => [8, 8].reduce((all, r) => all + (r - answer) ** 2, 0) + 3 * answer ** 2, tried = Array.from({ length: 9001 }, (_, i) => i / 1000);
  near(tried.reduce((best, one) => (cost(one) < cost(best) ? one : best)), answerOf(16, 2, 3), 1e-3);
  near(cost(0) - cost(answerOf(16, 2, 3)), score(16, 2, 3));
});

test("the rows without a value go to the side that gains more", () => {
  const { missing, from, gain } = bestCut({ sum: [-12, 12, 10], count: [4, 4, 2] }, 0);
  assert.deepEqual([missing, from], ["right", 1]);
  near(gain, 144 / 4 + 22 ** 2 / 6 - 100 / 10);
  assert.deepEqual([(144 / 4 + 22 ** 2 / 6).toFixed(1), (4 / 6 + 36).toFixed(1)], ["116.7", "36.7"]);
});

test("a tree grown in three ways: the errors of the text", () => {
  const [level, leaf, same] = (["level", "leaf", "same"] as const).map(grown);
  assert.equal(FLATS, 2000);
  assert.deepEqual([level.errors[4], leaf.errors[4], level.errors[7], leaf.errors[7], same.errors[3]].map(Math.round), [537, 527, 493, 493, 525]);
  said(["la crescita per foglia è già a 527 $, quella per livelli a 537. Con sette sono pari"], ["leaf-wise growth is already at $527, growth by levels at 537. With seven they are level"]);
  // The error by sending every flat down the tree again.
  const y = flats.rows.map((line) => line[10]!), all = y.map((_, i) => i), codes = [0, 1, 2, 8, 9].map((k) => (k < 6 ? flats.rows.map((line) => line[k] ?? NaN) : written(flats.rows.map((line) => line[k]!), y, all, "before", generator(1))));
  let squares = 0;
  for (const i of all) {
    let node = leaf.root;
    while (node.left) {
      const value = codes[["m2", "bedrooms", "bathrooms", "state", "city"].indexOf(leaf.question(node).column)][i];
      node = (Number.isNaN(value) ? node.cut!.missing === "right" : value >= leaf.question(node).from) ? node.right! : node.left;
    }
    squares += (y[i] - mean(y) - answerOf(node.sum, node.count, 1)) ** 2;
  }
  near(Math.sqrt(squares / y.length), leaf.errors[7], 1e-6);
  // Seven questions in a row at most, with eight leaves: a column in which each is twice the one before.
  const powers = { columns: [Array.from({ length: 8 }, (_, i) => i)], y: [] }, ready = prepare(powers, powers.columns[0], 255), residuals = powers.columns[0].map((i) => 8 ** i);
  let deep = 0;
  for (const { root } of growing(ready, { residuals, weight: residuals.map(() => 1) }, powers.columns[0], { growth: "leaf", leaves: 8, price: 0 })) deep = Math.max(...leavesOf(root).map(({ depth }) => depth));
  assert.equal(deep, 7);
});

test("fewer rows: the large residuals, and each of the others for eight", () => {
  const residuals = Array.from({ length: 1000 }, (_, i) => (i % 2 ? i : -i)), { rows, weight } = sampled(residuals.map((_, i) => i), residuals, { top: 0.2, other: 0.1 }, generator(3));
  assert.equal(rows.length, 300);
  assert.ok(rows.slice(0, 200).every((i) => i >= 800 && weight[i] === 1) && rows.slice(200).every((i) => i < 800 && weight[i] === 8));
});

test("a city as a number, by hand", () => {
  assert.deepEqual(codesOf("all"), [12, 22, 12, 10, 12, 12]);
  assert.deepEqual(codesOf("before"), [14, 14, 12.5, 14, 13, 12]);
  assert.equal(Math.round(mean(flats.rows.map((line) => line[10]!)) / 100), COMING.mean);
  for (const name of ["Brooklyn, NY", "Topeka, KS"]) assert.equal(flats.rows.filter((line) => line[9] === flats.names.city.indexOf(name)).length, 1);
});

/** What the four trials of the leak end with, as the browser spec has it. */
test("the leak in the browser", () => {
  const ends = ([["before", false], ["all", false], ["before", true], ["all", true]] as const).map(([how, dealt]) => {
    let last!: Progress;
    for (last of leaking(how, dealt));
    assert.equal(last.trees, LEAK.trees);
    return [Math.round(last.seen), Math.round(last.fresh)];
  });
  assert.deepEqual([PARTS.training.length, PARTS.fresh.length], [1200, 400]);
  assert.deepEqual(ends, [[325, 409], [221, 428], [347, 427], [315, 445]]);
});

const all = saved as unknown as Record<string, Result>, of = (name: Name, idea: string) => Array.from({ length: DRAWS }, (_, i) => all[`${name} / ${idea} / ${i + 1}`]);
/** Mean RMSE on the rows never seen; and its distance from BASE, draw by draw. */
const fresh = (name: Name, idea: string) => mean(of(name, idea).map((result) => result[3])), gaps = (name: Name, idea: string) => of(name, idea).map((result, i) => result[3] - of(name, "base")[i][3]);

test("the counts saved are whole, and a part done again gives the same", () => {
  assert.equal(Object.keys(all).length, DRAWS * (ideasOf("rent").length + ideasOf("plant").length));
  for (const [name, idea] of [["rent", "names from the others"], ["rent", "large residuals"], ["plant", "8 intervals"]] as const) assert.deepEqual(measure(tableOf(name), 1, IDEAS[idea]), all[`${name} / ${idea} / 1`]);
  const { training, aside, fresh } = partsOf(9630, 7);
  assert.equal(new Set([...Array.from(training), ...Array.from(aside), ...Array.from(fresh)]).size, 9630);
});

// RACE

test("the two texts have the same parts and the same Python", () => {
  const parts = (locale: string, sign: RegExp) => [...raw(locale).matchAll(sign)].map((found) => found[1]);
  for (const sign of [/<Demo id="([^"]+)"/g, /<Exercise\s+id="([^"]+)"/g, /<CodePanel demo="[^"]+" [^>]*region="([^"]+)"/g, /answer=\{([^}]+)\}/g, /^(#{2,3}) /gm, /<Library [^>]*url="([^"]+)"/g, /```python\n([^`]+)```/g, /<LessonTitle id="([^"]+)"/g, /\{ id: "([^"]+)"/g]) {
    assert.ok(parts("it", sign).length);
    assert.deepEqual(parts("it", sign), parts("en", sign));
  }
});
