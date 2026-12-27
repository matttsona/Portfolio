// The lesson "Il margine più largo: SVM": its calculations, and the numbers in its two texts against the code.
// The fits, the validations and the thousand draws were also worked out by a second program, with scikit-learn.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { test } from "node:test";
import { C, calm, descend, rate, score } from "../../src/contents/learn/lessons/svm/model.ts";
import {
  anyBorder, type Border, type Cases, costOf, draw, EIGHT, FEW, FOLDS, hinge, HUNDRED, lengthOf, logistic, lowest, mistakes, ninth, pick, PRICES, rescale, scoreOf, SEX, softly, SPECIES, STEPS, TWENTY, validate, widest, widthOf,
} from "../../src/contents/learn/lessons/svm/samples.ts";
// The counts that take too long for a test, made by the script beside them (counts-svm.ts).
import counts from "./counts-svm.json" with { type: "json" };
// And the 200 splits of the breast lumps, made with scikit-learn (counts-svm-cancer.py).
import cancer from "./counts-svm-cancer.json" with { type: "json" };

/** A lesson's text as the reader finds it: the marks out, the signs plain. */
const textOf = (locale: string) => readFileSync(resolve(import.meta.dirname, `../../src/contents/learn/lessons/svm/${locale}.mdx`), "utf-8")
  .replace(/<\/?(Term|Concept)[^>]*>/g, "").replace(/\s+/g, " ").replaceAll("’", "'").replaceAll("−", "-");
const TEXT = { it: textOf("it"), en: textOf("en") };
function said(it: string[], en: string[]): void {
  for (const [locale, phrases] of [["it", it], ["en", en]] as const) for (const phrase of phrases) assert.ok(TEXT[locale].includes(phrase), `${locale}.mdx does not say "${phrase}"`);
}
const it = (n: number, digits = 2) => new Intl.NumberFormat("it", { minimumFractionDigits: digits, maximumFractionDigits: digits }).format(n);
const en = (n: number, digits = 2) => new Intl.NumberFormat("en", { minimumFractionDigits: digits, maximumFractionDigits: digits }).format(n);
const near = (value: number, expected: number, tolerance = 1e-6) => assert.ok(Math.abs(value - expected) <= tolerance, `${value} is not ${expected}`);
const count = (cases: Cases, side: number) => cases.y.filter((y) => y === side).length;
const holders = (push: number[]) => push.filter((value) => value > 1e-6).length;
const names = (push: number[], all = "ABCDEFGHX") => push.map((value, i) => (value > 1e-6 ? all[i] : "")).join("");

test("the data", () => {
  assert.deepEqual([SEX.y.length, SPECIES.y.length, TWENTY.rest.y.length, count(TWENTY.seen, 1), count(TWENTY.seen, -1)], [333, 214, 194, 5, 15]);
  assert.deepEqual([count(HUNDRED.seen, 1), count(HUNDRED.seen, -1), HUNDRED.rest.y.length], [46, 54, 233]);
  said(["5 Chinstrap (cerchi pieni) e 15 Adelia", "46 maschi e 54 femmine", "ne restano 333"], ["5 Chinstraps (full circles) and 15 Adelies", "46 males and 54 females", "333 remain"]);
});

test("by hand: the widest street of the twenty, and what the sliders reach", () => {
  const street = widest(TWENTY.seen), at = (height: number, slope: number): Border => ({ w: [-slope, 1], b: slope * 195 - height });
  const wide = (border: Border) => 2 * Math.min(...TWENTY.seen.x.map((row, i) => (TWENTY.seen.y[i] * scoreOf(border, row)) / lengthOf(border.w)));
  near(wide(street), widthOf(street), 1e-6);
  said([`La strada più larga possibile misura ${it(widthOf(street))} mm`], [`The widest street possible measures ${en(widthOf(street))} mm`]);
  const found: [number, number][] = [];
  let others = 0, clean = 0, bad = 0;
  for (let i = 0; i <= 48; i++) for (let j = 0; j <= 30; j++) {
    const height = 38 + i / 4, slope = (j - 10) / 20, width = wide(at(height, slope));
    assert.ok(width <= widthOf(street) + 1e-9);
    if (width >= 3.3) found.push([height, slope]);
    if (width > 0) clean++;
    if (width > 0 && mistakes(at(height, slope), TWENTY.rest) >= 27) bad++;
    if (width > 0 && width < 2 && mistakes(at(height, slope), TWENTY.rest) <= 10) others++;
  }
  assert.deepEqual(found, [[44, 0.1], [44, 0.15], [44, 0.2]]);
  assert.ok(others > 0);
  assert.deepEqual([clean, bad, Math.round(clean / bad)], [186, 27, 7]);
  assert.equal(mistakes(at(44.25, 0.45), TWENTY.seen), 0);
  assert.deepEqual([[44.25, 0.45], ...found].map(([h, s]) => mistakes(at(h, s), TWENTY.rest)), [27, 9, 8, 7]);
  said(["altezza 44 e pendenza fra 0,1 e 0,2", "sui 194 nuovi erano 27. Ora sono da 7 a 9", "solo una su sette va così male"], ["height 44 and slope between 0.1 and 0.2", "there were 27 on the 194 new ones. Now there are 7 to 9", "only one in seven does this badly"]);
});

test("a thousand draws: the widest street against any border", () => {
  const [one, two] = counts.all.map(({ streets }) => streets), share = (value: number, n: number) => (100 * value) / (SPECIES.y.length - n);
  said(one.map(({ n, widest, any }) => `| ${n} | ${it(share(widest[0], n), 1)}% | ${it(share(any[0], n), 1)}% |`), one.map(({ n, widest, any }) => `| ${n} | ${en(share(widest[0], n), 1)}% | ${en(share(any[0], n), 1)}% |`));
  const street = (n: number) => Array.from({ length: 200 }, (_, seed) => draw(SPECIES, n, seed + 1).seen).filter((seen) => anyBorder(seen, () => 0.5)).map((seen) => widthOf(widest(seen, Infinity, 1e-5))).sort((a, b) => a - b), usual = (n: number) => { const all = street(n); return all[all.length >> 1]; };
  assert.ok(usual(12) > 3.5 && usual(12) < 5 && usual(40) > 1 && usual(40) < 1.6, `${usual(12)}, ${usual(40)}`);
  one.forEach(({ n, widest, any }, i) => {
    assert.ok(widest[0] < any[0] && two[i].widest[0] < two[i].any[0]);
    for (const what of ["widest", "any"] as const) assert.ok(Math.abs(share(one[i][what][0], n) - share(two[i][what][0], n)) <= 0.56, `${n} ${what}`);
  });
  said([`${one[0].separable} con 12 pinguini, ${one[2].separable} con 40`, `vince ${one[0].wins} volte su ${one[0].separable} e pareggia ${one[0].ties}`], [`${one[0].separable} with 12 penguins, ${one[2].separable} with 40`, `wins ${one[0].wins} times out of ${one[0].separable} and ties ${one[0].ties}`]);
});

test("the eight points: the border, the distances, who holds the street", () => {
  const all = widest(EIGHT);
  near(all.w[0], 0.3); near(all.w[1], 0.4); near(all.b, 0.3); near(widthOf(all), 4);
  assert.equal(names(all.push), "AEF");
  for (const [i, value] of [[0, 0.125], [4, 0.075], [5, 0.05]]) near(all.push[i], value);
  near(score([3, 2], [0.3, 0.4], 0.3), 2, 1e-9);
  near(score([1, 1], [0.3, 0.4], 0.3) / 0.5, 2, 1e-9);
  const without = (out: string) => widest(pick(EIGHT, [..."ABCDEFGH"].flatMap((name, i) => (out.includes(name) ? [] : [i]))));
  near(widthOf(without("BCDGH")), 4);
  for (const name of "BCDGH") near(widthOf(without(name)), 4);
  const [a, e, f] = [..."AEF"].map((name) => widthOf(without(name)));
  said([`Se togli A la strada si allarga a ${it(a)}, senza E a ${it(e)}, senza F a ${it(f)}`], [`If you take A away the street widens to ${en(a)}, without E to ${en(e)}, without F to ${en(f)}`]);
  const pushes = all.push, sumOf = (forces: number[]) => forces.reduce((sum, force, i) => sum + force - EIGHT.x.reduce((part, row, j) => part + (force * forces[j] * EIGHT.y[i] * EIGHT.y[j] * (row[0] * EIGHT.x[i][0] + row[1] * EIGHT.x[i][1])) / 2, 0), 0);
  // (At the best forces the sum of the deepening is the lowest cost, ½ × 0.25.)
  near(sumOf(pushes), 0.125);
  // A point on the edge can have no force at all: D, without E, G and H.
  const some = pick(EIGHT, [0, 1, 2, 3, 5]), street = widest(some);
  near(scoreOf(street, some.x[3]), 1, 1e-6);
  assert.equal(names(street.push, "ABCDF"), "AF");
  // The best weights are unique, b not always: with C = 0.01 it can go from -0.08 to 0.10.
  const { w } = widest(EIGHT, 0.01), cost = (b: number) => costOf({ w, b }, EIGHT, 0.01);
  near(cost(-0.08), cost(0.1), 1e-9);
  assert.ok(cost(-0.1) > cost(0) + 1e-5 && cost(0.12) > cost(0) + 1e-5);
  // From the points: the sum of the deepening, and no border costs less than this one.
  near(0.125 * 5 - 0.075 * -11 - 0.05 * -5 + 0.3, 2, 1e-9);
  for (const price of [0.125, 0.5, 1, 100]) near(widthOf(widest(EIGHT, price)), 4, 1e-5);
  assert.ok(widthOf(widest(EIGHT, 0.12)) > 4.05);
  for (let k = 0; k < 400; k++) {
    const other = { w: [0.3 + 0.2 * Math.cos(k), 0.4 + 0.2 * Math.sin(3 * k)], b: 0.3 + 0.3 * Math.sin(7 * k) };
    assert.ok(costOf(other, EIGHT, 1) > costOf(all, EIGHT, 1));
  }
});

test("the exercises with other numbers", () => {
  assert.equal(0.5 * hinge(-1 * 2), 1.5);
  assert.equal((6 * 5) / 2, 15);
  for (const locale of ["it", "en"] as const) assert.match(TEXT[locale], /id="distance" kind="number" answer=\{2\}[\s\S]*id="price" kind="number" answer=\{1\.5\}[\s\S]*id="pairs" kind="number" answer=\{15\}/);
});

test("the knob: a hundred penguins", () => {
  const { seen, rest } = rescale(HUNDRED.seen, HUNDRED.rest), streets = PRICES.map((price) => widest(seen, price)), aside = validate(HUNDRED.seen, (cases, price) => widest(cases, price, 1e-5)), best = lowest(aside);
  assert.deepEqual([FOLDS, PRICES[best], aside[best], aside[0], mistakes(streets[0], rest), PRICES.length], [5, 1, 8, 42, 112, 13]);
  for (let k = 1; k < streets.length; k++) assert.ok(widthOf(streets[k]) <= widthOf(streets[k - 1]) + 1e-6, "a higher price, a narrower street");
  const from = aside.slice(PRICES.indexOf(0.1));
  assert.equal(Math.max(...from) - Math.min(...from), 2);
  said([`È C = 1: 8 sbagli, strada larga ${it(widthOf(streets[best]))}, e la reggono ${holders(streets[best].push)} pinguini. Con 0,01 la strada è larga ${it(widthOf(streets[0]))}: dentro ci sono quasi tutti e gli sbagli salgono a 42`, "erano 112 su 233"],
    [`It is C = 1: 8 mistakes, a street ${en(widthOf(streets[best]))} wide, and ${holders(streets[best].push)} penguins hold it up. With 0.01 the street is ${en(widthOf(streets[0]))} wide: nearly all of them are inside and the mistakes go up to 42`, "were 112 out of 233"]);
  assert.ok(seen.x.filter((row) => Math.abs(scoreOf(streets[0], row)) < 1).length > 85);
  // No line separates the hundred: with any price someone is on the wrong side.
  assert.ok(mistakes(widest(seen, 1e4, 1e-3), seen) > 0);
});

test("what a mistake costs, and the ninth point", () => {
  said([`con punteggio 4 sono ${it(softly(4))}`], [`with score 4 it is ${en(softly(4))}`]);
  near(softly(-4) - softly(-3), 1, 0.05);
  const first = widest(EIGHT, 1);
  for (let far = -8; far <= 8; far++) {
    const cases = { x: [...EIGHT.x, ninth(far)], y: [...EIGHT.y, 1] }, svm = widest(cases, 1), curve = logistic(cases, 1);
    near(scoreOf(first, ninth(far)) / lengthOf(first.w), far, 1e-5);
    assert.equal(mistakes(svm, EIGHT), 0);
    assert.equal(mistakes(curve, EIGHT), far <= -4 ? 1 : 0, `X at ${far}`);
    if (far >= 2) near(Math.hypot(svm.w[0] - first.w[0], svm.w[1] - first.w[1], svm.b - first.b), 0, 1e-5);
    if (far >= 4) assert.ok(Math.abs(curve.b - logistic({ x: [...EIGHT.x, ninth(8)], y: cases.y }, 1).b) < 0.1);
    if (far === -8) said([`la strada è larga ${it(widthOf(svm))}`], [`the street is ${en(widthOf(svm))} wide`]);
  }
});

test("the descent: close to the exact border, and jumping with a fixed step", () => {
  const run = (price: number, pace = calm) => [...descend(EIGHT.x, EIGHT.y, price, rate, pace, STEPS)], end = run(C).at(-1)!;
  const reached = (price: number) => widthOf(run(price).at(-1)!), exact = (price: number) => widthOf(widest(EIGHT, price));
  for (const price of [0.125, 1, 10]) near(exact(price), 4, 1e-5);
  near(exact(0.1), 5, 1e-5);
  said([`Al passo 200 la strada è larga ${it(widthOf(end))}`, `Per esempio 0,05: la demo arriva a ${it(reached(0.05))}, e la strada esatta è larga ${it(exact(0.05))}`, `Con 0,1 la demo arriva a ${it(reached(0.1))}, e quella esatta è 5`, `con 10 la demo si ferma a ${it(reached(10))}`],
    [`At step 200 the street is ${en(widthOf(end))} wide`, `For example 0.05: the demo reaches ${en(reached(0.05))}, and the exact street is ${en(exact(0.05))} wide`, `With 0.1 the demo reaches ${en(reached(0.1))}, and the exact one is 5`, `with 10 the demo stops at ${en(reached(10))}`]);
  // Above the lowest cost, 0.125, after a thousand steps: the fixed step stays ten times as far.
  const above = (pace: number) => [...descend(EIGHT.x, EIGHT.y, C, rate, pace, 1000)].slice(-50).reduce((sum, border) => sum + (costOf(border, EIGHT, 1) - 0.125) / 50, 0);
  assert.ok(above(calm) < 0.001 && above(0) > 10 * above(calm));
  // With nobody exactly on the edge a fixed step stops too: C = 0.01.
  const best = widest(EIGHT, 0.01), still = [...descend(EIGHT.x, EIGHT.y, 0.01, rate, 0, 5000)].at(-1)!;
  assert.ok(EIGHT.x.every((point, i) => Math.abs(EIGHT.y[i] * scoreOf(best, point) - 1) > 0.05));
  near(costOf(still, EIGHT, 0.01), costOf(best, EIGHT, 0.01), 1e-9);
});

test("beside the logistic regression: a thousand draws, and a thousand more", () => {
  const [one, two] = counts.all.map(({ race }) => race);
  said([`| SVM | ${one.svm[1]} | ${one.svm[0]} e ${one.svm[2]} |`, `| Logistica | ${one.logistic[1]} | ${one.logistic[0]} e ${one.logistic[2]} |`, `in ${one.svmWins} estrazioni, la logistica in ${one.logisticWins}`, `sono ${it(one.means[0], 1)} contro ${it(one.means[1], 1)}`, `distano in media ${it(one.apart, 1)} pinguini`, `si sposta di ${it(one.draw, 1)}`, `di solito sono circa ${one.hold[1]} su 100, e 8 volte su 10 sono fra ${one.hold[0]} e ${one.hold[2]}`],
    [`| SVM | ${one.svm[1]} | ${one.svm[0]} and ${one.svm[2]} |`, `| Logistic | ${one.logistic[1]} | ${one.logistic[0]} and ${one.logistic[2]} |`, `in ${one.svmWins} draws, the logistic in ${one.logisticWins}`, `it is ${en(one.means[0], 1)} against ${en(one.means[1], 1)}`, `are ${en(one.apart, 1)} penguins apart on average`, `moves by ${en(one.draw, 1)}`, `usually they are about ${one.hold[1]} out of 100, and 8 times out of 10 they are between ${one.hold[0]} and ${one.hold[2]}`]);
  assert.deepEqual([two.svm[1], two.logistic[1]], [one.svm[1], one.logistic[1]]);
  for (const { apart, draw: moves, means } of [one, two]) assert.ok(apart < 0.6 * moves && Math.abs(means[0] - means[1]) < 0.2);
  // The test's own draws are the script's.
  const own = [1, 2, 3, 4, 5, 6].map((seed) => {
    const cases = draw(SEX, 100, seed), { seen, rest } = rescale(cases.seen, cases.rest), learn = (some: Cases, price: number) => widest(some, price, 1e-5);
    return mistakes(learn(seen, PRICES[lowest(validate(cases.seen, learn))]), rest);
  });
  assert.ok(own.every((n) => n > 15 && n < 45));
});

test("what misleads: the units, and ninety against ten", () => {
  const [{ units, few }, again] = counts.all;
  said([`passano da ${units.fixed[1]} a ${units.rawFixed[1]}`, `tornano a ${units.rawChosen[1]}, ma il valore scelto, in mediana, è ${units.rawPrice[1]} invece di ${it(counts.all[0].race.price[1], 1)}`], [`go from ${units.fixed[1]} to ${units.rawFixed[1]}`, `come back to ${units.rawChosen[1]}, but the median value chosen is ${units.rawPrice[1]} instead of ${en(counts.all[0].race.price[1], 1)}`]);
  assert.ok(again.units.rawFixed[1] > 70 && again.units.rawChosen[1] <= 27 && again.units.rawPrice[1] >= 10);
  const round = (value: number) => Math.round(value);
  said([`dal ${round(few.males)}% all'${round(few.malesWeighted)}%, le femmine dal ${round(few.females)}% al ${round(few.femalesWeighted)}%`], [`from ${round(few.males)}% to ${round(few.malesWeighted)}%, the females from ${round(few.females)}% to ${round(few.femalesWeighted)}%`]);
  for (const key of ["males", "females", "malesWeighted", "femalesWeighted"] as const) assert.ok(Math.abs(few[key] - again.few[key]) < 1.5);
  const { seen, rest } = rescale(FEW.seen, FEW.rest), found = (times: number, side: number) => {
    const border = widest(seen, seen.y.map((y) => (y > 0 ? times : 1)), 1e-5);
    return rest.x.filter((row, i) => rest.y[i] === side && side * scoreOf(border, row) > 0).length;
  };
  assert.deepEqual([count(seen, 1), count(seen, -1), count(rest, 1), count(rest, -1)], [10, 90, 158, 75]);
  assert.deepEqual([1, 5, 6].map((times) => [found(times, 1), found(times, -1)]), [[85, 74], [134, 68], [141, 68]]);
  for (let times = 1; times <= 12; times++) assert.equal(Math.min(found(times, 1) / 158, found(times, -1) / 75) >= 0.85, times >= 6);
  said(["Basta moltiplicare per 6: 141 maschi su 158 e 68 femmine su 75. Senza correzione i maschi riconosciuti erano 85", "con 6 femmine in meno"], ["Multiplying by 6 is enough: 141 males out of 158 and 68 females out of 75. Without the correction 85 males were recognised", "with 6 fewer females"]);
});

test("in practice: one split of the breast lumps, and two hundred", () => {
  assert.deepEqual([cancer.rows, cancer.columns, cancer.medians[0]], [569, 30, cancer.medians[1]]);
  const [svm, curve] = cancer.first, code = [`# SVC ${svm} wrong out of 369`, `# LogisticRegression ${curve} wrong out of 369`];
  said([...code, "569 noduli del seno, trenta misure", `su ${cancer.splits} divisioni la mediana è ${cancer.medians[0]} sbagli per tutti e due, la SVM vince ${cancer.svmWins} volte e la logistica ${cancer.logisticWins}`],
    [...code, "569 breast lumps, thirty measures", `over ${cancer.splits} splits the median is ${cancer.medians[0]} mistakes for both, the SVM wins ${cancer.svmWins} times and the logistic ${cancer.logisticWins}`]);
  // Made with the libraries the text names.
  for (const name of cancer.with) assert.ok(TEXT.it.includes(name.replace(/^(Python \d+\.\d+).*/, "$1")), name);
});
