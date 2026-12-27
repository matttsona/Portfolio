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
import doctors from "./race-xgboost-lightgbm-catboost/doctors.json" with { type: "json" };
import times from "./race-xgboost-lightgbm-catboost/times-ideas.json" with { type: "json" };
import tookSaved from "./race-xgboost-lightgbm-catboost/times.json" with { type: "json" };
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
  // With price 2 another cut is the best of the eleven.
  const { sum: sums, count } = grouped(12), cutAt = (price: number) => { const { from } = bestCut({ sum: sums, count }, price); return (TWELVE.m2[from - 1] + TWELVE.m2[from]) / 2; };
  assert.deepEqual([cutAt(0), cutAt(1), cutAt(2)], [98, 98, 58.5]);
  said(["con prezzo 2 il migliore si sposta da 98 a 58,5 m²"], ["with price 2 the best one moves from 98 to 58.5 m²"]);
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
  said(["la crescita per foglia è già a 527 $, quella per livelli a 537. Con sette sono pari"], ["leaf-wise growth is already at $527, growth by levels at 537. With seven they are equal"]);
  // The two names in the caption, as the tree has them.
  const names = [...leaf.born.keys()].filter((node) => node.left).map((node) => leaf.question(node)).concat([...level.born.keys()].filter((node) => node.left).map((node) => level.question(node)));
  for (const [column, from] of [["state", 1760], ["city", 2479]] as const) assert.ok(names.some((one) => one.column === column && Math.round(one.from) === from), `${column} ${from}`);
  said(["«stato ≥ 1760» e «città ≥ 2479»"], ["“state ≥ 1,760” and “city ≥ 2,479”"]);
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
  // The exercise: a seventh in Dallas at 18, then an eighth to predict.
  assert.equal((sum(COMING.rent.filter((_, i) => COMING.city[i] === 0)) + 18 + COMING.mean) / 6, 13);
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

const better = (all: number[]) => all.filter((gap) => gap < 0).length;
const seen = (idea: string) => mean(of("rent", idea).map((result) => result[1]));
/** A row with the mean error of an idea on the two tables. */
const both = (names: [string, string], idea: string) => row(names, (write) => write(fresh("rent", idea)), (write) => write(fresh("plant", idea), 2));

test("the counts saved are whole, and a part done again gives the same", () => {
  assert.equal(Object.keys(all).length, DRAWS * (ideasOf("rent").length + ideasOf("plant").length));
  for (const [name, idea] of [["rent", "names from the others"], ["rent", "large residuals"], ["plant", "8 intervals"]] as const) assert.deepEqual(measure(tableOf(name), 1, IDEAS[idea]), all[`${name} / ${idea} / 1`]);
  const { training, aside, fresh } = partsOf(9630, 7);
  assert.equal(new Set([...Array.from(training), ...Array.from(aside), ...Array.from(fresh)]).size, 9630);
});

test("intervals: the table, the cuts there are", () => {
  both(["Tutti i tagli", "All the cuts"], "all cuts");
  both(["255", "255"], "base");
  both(["32", "32"], "32 intervals");
  both(["8", "8"], "8 intervals");
  assert.equal((100 * (fresh("plant", "base") / fresh("plant", "all cuts") - 1)).toFixed(0), "2");
  const { columns, rows, names } = tableOf("rent"), { training } = partsOf(rows.length, 1), y = rows.map((line) => line.at(-1)!);
  const data = { y, columns: columns.slice(0, -1).map((name, k) => (name in names! ? written(rows.map((line) => line[k]!), y, training, "before", generator(1)) : rows.map((line) => line[k] ?? NaN))) };
  const cuts = (most: number) => sum(prepare(data, training, most).edges.map((edges) => edges.length));
  assert.deepEqual([training.length, cuts(Infinity), cuts(255)], [5778, 22737, 1204]);
  said(["da 22.737 a 1204", "qui 57.780 somme"], ["from 22,737 down to 1,204", "here 57,780 additions"]);
  // One tree, in ms, on the computer of the lesson: times.ts.
  const ms = (idea: string) => times[`rent / ${idea}` as keyof typeof times];
  assert.ok(ms("all cuts").every((one) => one > 11 && one < 13.5) && ms("255 intervals").every((one) => one >= 2 && one < 2.6));
});

test("the price: little on both tables", () => {
  const rent = ["price 0", "base", "price 100"].map((idea) => fresh("rent", idea)), plant = ["price 0", "base", "price 100"].map((idea) => fresh("plant", idea).toFixed(2));
  assert.ok(rent.every((error) => error > 388 && error < 389), String(rent));
  assert.deepEqual(plant, ["3.21", "3.19", "3.27"]);
  // The two slopes: three spam messages at 0.75.
  const slope = 3 * 0.75 * 0.25;
  assert.deepEqual([slope, Number(answerOf(0.75, slope, 0).toFixed(3)), answerOf(0.75, slope, 1)], [0.5625, 1.333, 0.48]);
});

test("a missing value: three ways, one error", () => {
  assert.deepEqual(["base", "missing as smallest", "missing as middle"].map((idea) => fresh("rent", idea).toFixed(1)), ["388.4", "388.7", "388.7"]);
});

test("less work: the leaf that gains most, fewer rows", () => {
  both(["Per livelli, tutte le righe", "By levels, all the rows"], "base");
  both(["Per foglia", "Leaf-wise"], "leaf by leaf");
  both(["30% delle righe, scelte così", "30% of the rows, chosen this way"], "large residuals");
  both(["30% delle righe, a caso", "30% of the rows, at random"], "rows by chance");
  assert.deepEqual([better(gaps("rent", "leaf by leaf")), better(gaps("plant", "leaf by leaf"))], [19, 39]);
  assert.equal((100 * (1 - fresh("plant", "leaf by leaf") / fresh("plant", "base"))).toFixed(0), "2");
  const chosenRows = (["rent", "plant"] as const).map((name) => of(name, "large residuals").filter((result, i) => result[3] < of(name, "rows by chance")[i][3]).length);
  assert.deepEqual(chosenRows, [28, 30]);
});

test("the names as numbers: what the leak shows and what it costs", () => {
  for (const [names, idea] of [[["Non c’è", "Not there"], "no city"], [["Solo le righe prima", "Only the rows before"], "base"], [["Tutte le righe", "All the rows"], "city from all"], [["Tutte meno la propria", "All but its own"], "city from the others"], [["Tutte meno la propria, per tutti i nomi", "All but its own, for all the names"], "names from the others"]] as [[string, string], string][])
    row(names.map((name) => name.replaceAll("’", "'")) as [string, string], (write) => write(seen(idea)), (write) => write(fresh("rent", idea)));
  // As bad as the mean for everybody.
  const rents = tableOf("rent").rows.map((line) => line.at(-1)!), always = mean(Array.from({ length: DRAWS }, (_, i) => {
    const { training, fresh } = partsOf(rents.length, i + 1), one = mean(Array.from(training, (r) => rents[r]));
    return Math.sqrt(mean(Array.from(fresh, (r) => (rents[r] - one) ** 2)));
  }));
  assert.ok(Math.abs(always / fresh("rent", "names from the others") - 1) < 0.03, String(always));
  const { rows, names } = tableOf("rent"), flatsOf = names!.city.map(() => 0);
  for (const line of rows) flatsOf[line[9]!]++;
  // Few names, some with more than a thousand adverts; and the photo alone.
  for (const [name, all] of [["photo", 3], ["site", 12], ["state", 51]] as const) {
    const k = tableOf("rent").columns.indexOf(name), many = names![name].map((_, i) => rows.filter((line) => line[k] === i).length);
    assert.equal(many.length, all);
    assert.ok(Math.max(...many) > 1000, name);
  }
  assert.ok(flatsOf.filter((count) => count < 10).length / flatsOf.length > 0.85);
  assert.equal(fresh("rent", "photo names from the others").toFixed(0), "695");
  said(["dice solo «sì», «no» o «miniatura»: 695 $"], ["it only says “yes”, “no” or “thumbnail”: $695"]);
  assert.deepEqual([[20, 30], [10, 30], [10, 20]].map((others) => (sum([...others, COMING.mean]) / 3).toFixed(1)), ["21.3", "18.0", "14.7"]);
});

test("one question for a whole level: no worse, with twice the trees", () => {
  assert.deepEqual([fresh("rent", "same question").toFixed(0), fresh("rent", "base").toFixed(0), fresh("plant", "same question").toFixed(2), fresh("plant", "base").toFixed(2)], ["383", "388", "3.17", "3.19"]);
  for (const name of ["rent", "plant"] as const) assert.equal((middle(of(name, "same question").map(([trees]) => trees)) / middle(of(name, "base").map(([trees]) => trees))).toFixed(0), "2");
  said(["383 $ contro 388, sulla centrale 3,17 MW contro 3,19"], ["$383 against 388, on the plant 3.17 MW against 3.19"]);
});

test("the two sets of twenty draws say the same", () => {
  for (const [name, idea] of [["rent", "8 intervals"], ["rent", "32 intervals"], ["rent", "same question"], ["rent", "city from all"], ["rent", "large residuals"], ["plant", "all cuts"], ["plant", "leaf by leaf"], ["plant", "large residuals"], ["plant", "price 100"]] as const) {
    const [first, second] = [gaps(name, idea).slice(0, 20), gaps(name, idea).slice(20)].map(mean);
    assert.ok(first * second > 0 && Math.abs(first - second) < 0.5 * Math.max(Math.abs(first), Math.abs(second)), `${name} ${idea} ${first} ${second}`);
  }
});

const took = tookSaved as { results: Record<string, number[]> };
const DEALT = Array.from({ length: 20 }, (_, draw) => draw), KINDS = ["rent", "plant"] as const;
/** Errors of the twenty draws in race.json: of a way as it comes, with the stop only (the first attempt), of the attempt chosen, or with one thing changed. */
const racing = {
  default: (table: Raced, way: Way) => DEALT.map((draw) => results[`${table} / default / ${way} / ${draw}`].fresh),
  stop: (table: Raced, way: Way) => DEALT.map((draw) => attempts(table, way, draw)[0].fresh),
  tuned: (table: Raced, way: Way) => DEALT.map((draw) => chosen(attempts(table, way, draw)).fresh),
  other: (table: Raced, name: string) => DEALT.map((draw) => results[`${table} / other / ${name} / ${draw}`].fresh),
};
const LIBRARIES = WAYS.filter((way) => way !== "ours");

test("the race: the page has what race.py saved, whole", () => {
  assert.deepEqual(race, forPage());
  assert.equal(Object.keys(results).length, 20 * (6 + 9 + 6 + 1 + 5) + 20 * 2 * 10 * 5);
});

test("the race on the rents: who, by how much, in how many draws", () => {
  const errors = errorsOf("rent", "default"), first = ranked(errors), libraries = first.filter(({ way }) => way !== "ours");
  assert.deepEqual([first[0].way, first[1].way, libraries.at(-1)!.way, beats(errors, "sklearn", "xgboost"), wins(errors, "sklearn")], ["sklearn", "xgboost", "lightgbm", 18, 16]);
  assert.deepEqual(DEALT.filter((draw) => ranked(errors, draw)[0].way !== "sklearn").map((draw) => draw + 1), [1, 4, 6, 15]);
  for (const way of WAYS) assert.ok(Math.max(...errors[way]) - Math.min(...errors[way]) > 50, way);
  assert.equal(Math.round(libraries.at(-1)!.error) - Math.round(libraries[0].error), 12);
  const dollars = (all: number[]) => (write: typeof it) => write(middle(all)), changed = (name: string) => dollars(racing.other("rent", name));
  row(["XGBoost, un sì o no per nome", "XGBoost, a yes or no for each name"], dollars(racing.default("rent", "xgboost")));
  row(["XGBoost, gruppi di nomi", "XGBoost, groups of names"], changed("xgboost, names in groups"));
  row(["XGBoost, la città come numero", "XGBoost, the city as a number"], changed("xgboost, city as a number"));
  row(["LightGBM, gruppi di nomi", "LightGBM, groups of names"], dollars(racing.default("rent", "lightgbm")));
  row(["LightGBM, si fida dei nomi rari", "LightGBM, trusting rare names"], changed("lightgbm, trusting small cities"));
  row(["LightGBM, la città come numero", "LightGBM, the city as a number"], changed("lightgbm, city as a number"));
  // The same encoding for LightGBM: the median of scikit-learn.
  assert.equal(Math.round(middle(racing.other("rent", "lightgbm, city as a number"))), Math.round(first[0].error));
  const none = LIBRARIES.map((way) => Math.round(middle(racing.other("rent", `${way}, no city`))));
  assert.deepEqual([Math.min(...none), Math.max(...none)], [430, 438]);
  assert.ok(middle(racing.other("rent", "lightgbm, trusting small cities")) < first[0].error);
});

test("the race on the plant: the three columns", () => {
  const names: Record<Way, [string, string]> = { xgboost: ["XGBoost", "XGBoost"], lightgbm: ["LightGBM", "LightGBM"], catboost: ["CatBoost", "CatBoost"], sklearn: ["scikit-learn", "scikit-learn"], ours: ["Il nostro", "Ours"] };
  for (const way of WAYS) row(names[way], ...(["default", "stop", "tuned"] as const).map((mode) => (write: typeof it) => write(middle(racing[mode]("plant", way)), 2)));
});

test("the race with settings chosen: who moves, the cap, the two sets of ten draws", () => {
  const chosenOf = (table: Raced) => ranked(errorsOf(table, "tuned")), rent = errorsOf("rent", "tuned"), plant = errorsOf("plant", "tuned");
  assert.deepEqual([chosenOf("rent")[0].way, beats(rent, "xgboost", "sklearn"), chosenOf("plant")[0].way, wins(plant, "catboost")], ["xgboost", 19, "catboost", 15]);
  assert.equal((chosenOf("plant")[1].error - chosenOf("plant")[0].error).toFixed(2), "0.04");
  const spread = (mode: "default" | "stop") => { const all = WAYS.map((way) => middle(racing[mode]("plant", way))); return Math.max(...all) - Math.min(...all); };
  assert.ok(spread("default") > 0.28 && spread("default") < 0.3);
  assert.equal(spread("stop").toFixed(2), "0.06");
  // A hundred trees with the same share for the four that make a hundred: the distance is almost gone, and XGBoost at 0.1 falls back among them.
  const three = [middle(racing.default("plant", "xgboost")), ...["lightgbm", "sklearn", "ours"].map((way) => middle(racing.other("plant", `${way}, share 0.3`)))];
  assert.equal(Math.min(...three), three[0]);
  assert.equal((Math.max(...three) - three[0]).toFixed(2), "0.04");
  const slower = middle(racing.other("plant", "xgboost, share 0.1"));
  assert.ok(slower > middle(racing.default("plant", "catboost")) && Math.abs(slower - middle(racing.default("plant", "lightgbm"))) < 0.01);
  const [before, after] = (["default", "tuned"] as const).map((mode) => middle(racing[mode]("rent", "xgboost")));
  assert.deepEqual([before, after].map(Math.round), [373, 356]);
  for (const way of WAYS) if (way !== "xgboost") assert.ok(Math.abs(middle(racing.tuned("rent", way)) - middle(racing.default("rent", way))) < 2, way);
  assert.equal(Math.round(middle(racing.tuned("rent", "lightgbm"))), 380);
  assert.ok(Math.abs(middle(racing.stop("rent", "lightgbm")) - middle(racing.default("rent", "lightgbm"))) < 0.5);
  // Not stopped yet at 3000 trees: the lowest error is in the last fifty.
  const capped = (table: Raced, way: Way) => DEALT.flatMap((draw) => attempts(table, way, draw)).filter(({ trees }) => trees >= 2950).length;
  assert.deepEqual([capped("plant", "catboost"), capped("rent", "xgboost")], [92, 28]);
  for (const table of KINDS) for (const mode of ["default", "tuned"] as const) {
    const errors = errorsOf(table, mode), half = (from: number) => ranked(Object.fromEntries(WAYS.map((way) => [way, errors[way].slice(from, from + 10)])) as Record<Way, number[]>)[0].way;
    assert.deepEqual([half(0), half(10)], [ranked(errors)[0].way, ranked(errors)[0].way], `${table} ${mode}`);
  }
  said(["Batte scikit-learn 19 volte su 20; di partenza perdeva 18 volte", "gli arrivano a 0,04 MW al massimo", "fra il primo e l'ultimo ci sono quasi 0,3 MW", "ne restano 0,06", "15 sorteggi su 20, ma per poco: 0,04 MW", "in 92 tentativi su 200", "in 28 tentativi su 200", "vanno da 367 $ (scikit-learn, con la città scritta da noi) a 386 (il nostro)", "| 430–438 |", "ballano 12 $"],
    ["It beats scikit-learn 19 times out of 20; by default it lost 18 times", "come within 0.04 MW of it", "almost 0.3 MW between the first and the last", "0.06 are left", "15 draws out of 20, but by little: 0.04 MW", "in 92 attempts out of 200", "in 28 attempts out of 200", "from $367 (scikit-learn, with the city written by us) to 386 (ours)", "| 430–438 |", "the gap is $12"]);
});

test("the times of the text are those saved", () => {
  const second = (table: Raced, way: Way) => (write: typeof it) => write(middle(took.results[`${table} ${way}`]), 2);
  for (const [way, names] of Object.entries({ lightgbm: ["LightGBM", "LightGBM"], xgboost: ["XGBoost", "XGBoost"], sklearn: ["scikit-learn", "scikit-learn"], ours: ["Il nostro", "Ours"], catboost: ["CatBoost", "CatBoost"] })) row(names as [string, string], second("rent", way as Way), second("plant", way as Way));
});

test("the doctors of the exercise: rare names trusted, or written as numbers", () => {
  const { default: plain, "cat_smooth 1": trusting, "200 trees": double, "by fifths": fifths } = doctors;
  assert.deepEqual([plain, trusting, fifths, double].map((all) => middle(all).toFixed(1)), ["4.5", "2.3", "2.5", "4.5"]);
  said(["è sceso da 4,5 a 2,3 e a 2,5"], ["went from 4.5 down to 2.3 and to 2.5"]);
});

test("the two texts have the same parts and the same Python", () => {
  const parts = (locale: string, sign: RegExp) => [...raw(locale).matchAll(sign)].map((found) => found[1]);
  for (const sign of [/<Demo id="([^"]+)"/g, /<Exercise\s+id="([^"]+)"/g, /<CodePanel demo="[^"]+" [^>]*region="([^"]+)"/g, /answer=\{([^}]+)\}/g, /^(#{2,3}) /gm, /<Library [^>]*url="([^"]+)"/g, /```python\n([^`]+)```/g, /<LessonTitle id="([^"]+)"/g, /\{ id: "([^"]+)"/g]) {
    assert.ok(parts("it", sign).length);
    assert.deepEqual(parts("it", sign), parts("en", sign));
  }
});
