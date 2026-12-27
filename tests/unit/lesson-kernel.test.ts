// The lesson "Il trucco del kernel": its calculations, and the numbers in its two texts against the code.
// The draws were also worked out by a second program, with scikit-learn: the first hundred agree one by one.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { test } from "node:test";
import grid from "../../src/contents/learn/lessons/kernel/data/griglia.json" with { type: "json" };
import { above, bell, below, columns, score, x, z } from "../../src/contents/learn/lessons/kernel/model.ts";
import {
  bellOf, columnsUpTo, cuts, dot, firstColumns, FOLDS, GAMMAS, gapOf, GREW, HUNDRED, learn, lengthSquared, LIKENESS, LIMIT, mistakes, pick, PLANTS, PRICES, rescale, RING, scoreAt, SEX, validate, WATER, wrongPlants,
} from "../../src/contents/learn/lessons/kernel/samples.ts";
import { hold } from "../../src/scripts/learn/kit/street.ts";
import { SIX } from "../../src/contents/learn/lessons/ridge-e-lasso/samples.ts";
import penguins from "../../src/contents/learn/lessons/svm/data/penguins.json" with { type: "json" };
// What takes too long for a test: the thousand draws (counts-kernel.ts), and with scikit-learn the 200 splits of the
// breast lumps and the times (counts-kernel-cancer.py, counts-kernel-time.py).
import cancer from "./counts-kernel-cancer.json" with { type: "json" };
import times from "./counts-kernel-time.json" with { type: "json" };
import counts from "./counts-kernel.json" with { type: "json" };

/** A lesson's text as the reader finds it: the marks out, the signs plain. */
const textOf = (locale: string) => readFileSync(resolve(import.meta.dirname, `../../src/contents/learn/lessons/kernel/${locale}.mdx`), "utf-8")
  .replace(/<\/?(Term|Concept)[^>]*>/g, "").replace(/\s+/g, " ").replaceAll("’", "'").replaceAll("−", "-");
const TEXT = { it: textOf("it"), en: textOf("en") };
function said(it: string[], en: string[]): void {
  for (const [locale, phrases] of [["it", it], ["en", en]] as const) for (const phrase of phrases) assert.ok(TEXT[locale].includes(phrase), `${locale}.mdx does not say "${phrase}"`);
}
const it = (n: number, digits = 0) => new Intl.NumberFormat("it", { minimumFractionDigits: digits, maximumFractionDigits: digits, useGrouping: "always" }).format(n);
const en = (n: number, digits = 0) => new Intl.NumberFormat("en", { minimumFractionDigits: digits, maximumFractionDigits: digits }).format(n);
const near = (value: number, expected: number, tolerance = 1e-9) => assert.ok(Math.abs(value - expected) <= tolerance, `${value} is not ${expected}`);
const sum = (values: number[]) => values.reduce((all, value) => all + value, 0);

test("by hand: one cut gets at least three plants wrong, a straight line up there none", () => {
  const single = [...WATER, 8].flatMap((cut) => [1, -1].map((side) => WATER.filter((water, i) => (water < cut ? side : -side) !== GREW[i]).length));
  assert.equal(Math.min(...single), 3);
  assert.equal(wrongPlants(7.5, -10), 0);
  const [a, b] = cuts(7.5, -10);
  said([`con pendenza 7,5 e altezza -10`, `a ${it(a, 2)} e a ${it(b, 2)} litri`], ["with slope 7.5 and height -10", `at ${en(a, 2)} and at ${en(b, 2)} litres`]);
  // Every pair of sliders without mistakes cuts twice.
  let clean = 0;
  for (let slope = 0; slope <= 10; slope += 0.5) for (let height = -20; height <= 40; height++) if (!wrongPlants(slope, height)) {
    clean++;
    assert.equal(cuts(slope, height).length, 2);
  }
  assert.ok(clean >= 5);
});

test("the ring: the best straight line, the circle that is a line up there", () => {
  assert.deepEqual([RING.y.length, RING.y.filter((y) => y > 0).length], [40, 14]);
  let best = 40;
  for (let k = 0; k < 720; k++) {
    const turn = (k * Math.PI) / 360, at = RING.x.map(([a, b]) => a * Math.cos(turn) + b * Math.sin(turn));
    for (const cut of [...at, 99]) best = Math.min(best, at.filter((value, i) => value < cut - 1e-9 !== RING.y[i] > 0).length);
  }
  assert.equal(best, 12);
  assert.ok(RING.x.every(([a, b], i) => a ** 2 + b ** 2 < LIMIT === RING.y[i] > 0));
  said(["La riga dritta migliore ne sbaglia 12", "Quattordici stanno al centro, ventisei in un anello"], ["The best straight line gets 12 of them wrong", "Fourteen are at the centre, twenty-six in a ring"]);
});

test("how many columns, and how many products", () => {
  assert.equal(columnsUpTo(2, 3), 10);
  assert.equal(columnsUpTo(2, 5), 21);
  // Counted one by one: the ways of choosing up to d measures, with repeats.
  const listed = (measures: number, degree: number, from = 0): number => 1 + (degree ? sum(Array.from({ length: measures - from }, (_, i) => listed(measures, degree - 1, from + i))) : 0);
  for (const [measures, degree] of [[2, 2], [2, 5], [3, 2], [10, 2], [10, 5], [5, 2], [100, 2]]) assert.equal(listed(measures, degree), columnsUpTo(degree, measures));
  const rows = (show: typeof it) => [2, 10, 100].map((n) => `| ${n} | ${show(columnsUpTo(2, n))} | ${show(columnsUpTo(5, n))} |`);
  said([...rows(it), "servono 96.560.646 prodotti", "ne bastano 104", "il grado 2 ha 21 colonne"], [...rows(en), "it takes 96,560,646 products", "104 are enough", "degree 2 has 21 columns"]);
  for (const locale of ["it", "en"] as const) assert.match(TEXT[locale], /id="columns" kind="number" answer=\{10\}[\s\S]*id="width" kind="number" answer=\{1\}[\s\S]*id="table" kind="number" answer=\{9\}/);
});

test("the same number both ways", () => {
  const steps = [...above(x, z)];
  assert.equal(steps.length, 6);
  near(steps.at(-1)!.sum, 36);
  assert.deepEqual(columns(x).map((value, j) => Math.round(value * columns(z)[j])), [1, 6, 4, 9, 4, 12]);
  said(["1 + 6 + 4 + 9 + 4 + 12 = 36"], ["1 + 6 + 4 + 9 + 4 + 12 = 36"]);
  for (let k = 0; k < 200; k++) {
    const a = [5 * Math.sin(k), 5 * Math.cos(3 * k)], b = [5 * Math.sin(7 * k), 5 * Math.cos(5 * k)];
    near([...above(a, b)].at(-1)!.sum, below(a, b), 1e-9);
  }
  near(below([1, 2], [1, -1]), 0);
  near([...above([1, 2], [1, -1])].at(-1)!.sum, 0);
});

test("the bell, and its columns", () => {
  const likeness = (far: number, gamma: number) => bell(0, far, gamma);
  said([`si somigliano ${it(likeness(1, 1), 2)}. A distanza 2 si somigliano ${it(likeness(2, 1), 2)}`, `è ancora ${it(likeness(2, 0.1), 2)}`], [`have a likeness of ${en(likeness(1, 1), 2)}. At distance 2 it is ${en(likeness(2, 1), 2)}`, `is still ${en(likeness(2, 0.1), 2)}`]);
  near(likeness(2, 1), likeness(1, 4));
  assert.ok(gapOf(12) > 0.01 && gapOf(13) < 0.01 && gapOf(40) < 1e-9);
  said([`Con 5 colonne lo scarto più grande è ${it(gapOf(5), 3)}`, "Con 13 scende sotto 0,01"], [`With 5 columns the largest gap is ${en(gapOf(5), 3)}`, "With 13 it falls below 0.01"]);
  // The column of the deepening, e^(-γx²) · xᵏ · √((2γ)ᵏ / k!), one by one.
  const column = (x: number, k: number, gamma: number) => Math.exp(-gamma * x * x) * x ** k * Math.sqrt((2 * gamma) ** k / Array.from({ length: k }, (_, i) => i + 1).reduce((all, i) => all * i, 1));
  for (const at of [-1, 0.3, 1.7, 4]) for (const n of [1, 5, 13]) near(firstColumns(at, n), sum(Array.from({ length: n }, (_, k) => column(at, k, 0.5) * column(2, k, 0.5))), 1e-12);
});

test("three likenesses, one of them no kernel", () => {
  near(lengthSquared(LIKENESS.near, [1, -1, 1]), -1);
  const steps = [-2, -1.5, -1, -0.5, 0, 0.5, 1, 1.5, 2];
  for (const a of steps) for (const b of steps) for (const c of steps) for (const way of [LIKENESS.bell, LIKENESS.square]) assert.ok(lengthSquared(way, [a, b, c]) >= -1e-9);
  // Without the condition the search for the forces stops at -20, with nothing lower close by, and -40 is there.
  const at = [0.2, 0.4, 0.6, 1, 1.2], y = [-1, -1, 1, -1, 1], table = at.map((a) => at.map((b) => LIKENESS.near(a, b)));
  const cost = (forces: number[]) => sum(forces.map((f, i) => sum(forces.map((g, j) => (f * g * y[i] * y[j] * table[i][j]) / 2)) - f)), balance = (forces: number[]) => sum(forces.map((f, i) => f * y[i]));
  const { push } = hold(table, y, 10);
  assert.deepEqual([push, cost(push), cost([0, 10, 10, 10, 10]), balance([0, 10, 10, 10, 10])], [[10, 0, 10, 0, 0], -20, -40, 0]);
  // (Close by: every balanced step of up to a tenth, from 0 to C.)
  const steps5 = [-0.1, -0.05, 0, 0.05, 0.1], moved = steps5.flatMap((a) => steps5.flatMap((b) => steps5.flatMap((c) => steps5.map((d) => [a, b, c, d]))));
  for (const [a, b, c, d] of moved) {
    const forces = [push[0] + a, push[1] + b, push[2] + c, push[3] + d, push[4] + a + b - c + d];
    if (forces.every((f) => f >= 0 && f <= 10)) assert.ok(Math.abs(balance(forces)) < 1e-9 && cost(forces) >= -20 - 1e-9);
  }
  assert.equal(LIKENESS.near(0, 0.8) + LIKENESS.near(0.8, 1.6) + LIKENESS.near(0, 1.6), 2);
});

test("thirteen plants: from one sensible stretch to a hole for the caterpillars", () => {
  const curves = GAMMAS.map((gamma) => learn(PLANTS, bellOf(gamma), 10, 1e-8)), wrong = curves.map((curve) => mistakes(curve, PLANTS));
  assert.deepEqual(wrong.map((n) => n > 0), GAMMAS.map((gamma) => gamma < 10));
  const stretches = curves.map((curve) => {
    const on = Array.from({ length: 751 }, (_, i) => scoreAt(curve, [i / 100]) > 0);
    return on.filter((yes, i) => yes && !on[i - 1]).length;
  });
  GAMMAS.forEach((gamma, i) => gamma >= 0.03 && gamma <= 3 && assert.deepEqual([wrong[i], stretches[i]], [1, 1]));
  const [ten, hundred] = [10, 100].map((gamma) => curves[GAMMAS.indexOf(gamma)]);
  assert.deepEqual([4, 4.2, 4.5].map((at) => scoreAt(ten, [at]) > 0), [true, false, true]);
  assert.ok(scoreAt(hundred, [2.75]) < 0 && scoreAt(hundred, [2.5]) > 0 && scoreAt(hundred, [3]) > 0);
  // Between the plants, far from them all, only b is left: just below zero.
  near(scoreAt(hundred, [2.75]), hundred.b, 0.005);
  assert.ok(hundred.b < 0 && hundred.b > -0.1);
  // Off the notches of the slider the smallest one is lower: the text asks among its values.
  assert.deepEqual([4.2, 4.3].map((gamma) => mistakes(learn(PLANTS, bellOf(gamma), 10, 1e-8), PLANTS)), [1, 0]);
  // The function in the text is the same sum.
  const force = ten.pull.map(Math.abs), side = ten.pull.map(Math.sign), points = ten.points.map(([at]) => at);
  for (const at of [0, 2.3, 4.2, 7]) near(score(at, points, force, side, ten.b, 10), scoreAt(ten, [at]));
  assert.ok(force.every((f) => f <= 10 + 1e-9));
  said(["È 10. Per dare", "Fra 0,03 e 3, invece, c'è uno sbaglio solo"], ["It is 10. To agree", "Between 0.03 and 3, instead, there is just one mistake"]);
});

test("a hundred penguins: the grid that comes worked out, and what the text says of it", () => {
  assert.equal(HUNDRED.rest.y.length, 233);
  const { seen, rest } = rescale(HUNDRED.seen, HUNDRED.rest), at = (gamma: number, price: number) => [grid.seen, grid.aside, grid.new].map((table) => table[GAMMAS.indexOf(gamma)][PRICES.indexOf(price)]);
  assert.deepEqual(validate(HUNDRED.seen), grid.aside);
  GAMMAS.forEach((gamma, g) => PRICES.forEach((price, p) => {
    const curve = learn(seen, bellOf(gamma), price);
    assert.deepEqual([mistakes(curve, seen), mistakes(curve, rest)], [grid.seen[g][p], grid.new[g][p]], `${gamma} ${price}`);
  }));
  const least = Math.min(...grid.aside.flat());
  assert.deepEqual([least, grid.aside.flat().filter((n) => n === least).length, FOLDS, GAMMAS.length * PRICES.length], [14, 1, 5, 36]);
  assert.deepEqual([at(0.3, 100), at(100, 10).filter((_, i) => i !== 1), at(0.01, 1).filter((_, i) => i !== 1)], [[11, 14, 50], [0, 74], [39, 97]]);
  const bestWith = (price: number) => { const own = GAMMAS.map((gamma) => at(gamma, price)[1]), low = Math.min(...own); return GAMMAS.filter((_, i) => own[i] === low); };
  assert.deepEqual([bestWith(0.1), bestWith(100)], [[3], [0.3]]);
  said(["È γ = 0,3 con C = 100: 14 sbagli su 100. Sui 233 pinguini nuovi ne fa 50", "gli sbagli sui visti sono 0, ma sui nuovi 74", "sono 39 sui visti e 97 sui nuovi", "con C = 0,1 il γ migliore è 3, con C = 100 è 0,3"],
    ["It is γ = 0.3 with C = 100: 14 mistakes out of 100. On the 233 new penguins it makes 50", "the mistakes on those seen are 0, but on the new ones 74", "there are 39 on those seen and 97 on the new ones", "with C = 0.1 the best γ is 3, with C = 100 it is 0.3"]);
  assert.equal(mistakes(learn(seen, dot, 1), rest), 99);
  // With gamma 100, far from the hundred only b is left: above zero, "male".
  const narrow = learn(seen, bellOf(100), 10);
  assert.ok(narrow.b > 0);
  near(scoreAt(narrow, [-2.7, 2.7]), narrow.b, 1e-6);
});

test("why the straight line fails: the species", () => {
  assert.ok(SEX.x.every(([bill, mass], i) => bill === penguins.bill[i] && mass === penguins.mass[i]));
  const all = SEX.y.map((_, i) => i), aside = (rows: number[]) => sum(Array.from({ length: FOLDS }, (_, fold) => {
    const { seen, rest } = rescale(pick(SEX, rows.filter((_, i) => i % FOLDS !== fold)), pick(SEX, rows.filter((_, i) => i % FOLDS === fold)));
    return mistakes(learn(seen, dot, 1), rest);
  }));
  const one = aside(all), each = sum([..."ACG"].map((name) => aside(all.filter((i) => penguins.species[i] === name))));
  said(["sbaglia 99 dei 233", `333 pinguini, ne sbaglia ${one}.`, `ne sbaglia ${each} in tutto`], ["it gets 99 of the 233", `333 penguins, gets ${one} wrong`, `gets ${each} wrong in all`]);
});

test("a thousand draws, and a thousand others", () => {
  const [first, second] = counts.sets, { bill, depth } = first, middle = (own: typeof bill) => [own.straight[1], own.logistic[1], own.bell[1]];
  const rows = middle(bill).map((value, i) => ` | ${value} | ${middle(depth)[i]} |`);
  said(["| SVM, confine dritto", "| Regressione logistica", "| SVM, campana"].map((name, i) => name + rows[i]), ["| SVM, straight border", "| Logistic regression", "| SVM, bell"].map((name, i) => name + rows[i]));
  assert.deepEqual([bill.bellWins, second.bill.bellWins], [1000, 1000]);
  const lost = 1000 - depth.bellWins - depth.ties, [straight, , curved] = depth.means;
  said([`dritta in ${depth.bellWins} estrazioni e di più in ${lost}`, `Qui in media fa un po' peggio, ${it(curved, 1)} sbagli contro ${it(straight, 1)}, e in qualche estrazione molto peggio`, `distano in media ${it(depth.apart, 1)} sbagli`, `si sposta di ${it(depth.draw, 1)}`],
    [`straight SVM in ${depth.bellWins} draws and more in ${lost}`, `Here it does a little worse on average, ${en(curved, 1)} mistakes against ${en(straight, 1)}, and in a few draws much worse`, `are ${en(depth.apart, 1)} mistakes apart`, `moves by ${en(depth.draw, 1)}`]);
  assert.ok(depth.worst >= 20 && depth.fiveMore > 50 && depth.fiveMore < 200);
  for (const what of ["bill", "depth"] as const) middle(first[what]).forEach((value, i) => assert.ok(Math.abs(value - middle(second[what])[i]) <= 1));
  // (Less than half, on average and in the median.)
  assert.ok(bill.bell[1] < bill.straight[1] / 2 && bill.means[2] < bill.means[0] / 2);
});

test("the price: the times as they were saved, and the size of the table", () => {
  const sizes = [2000, 8000, 32000] as const, of = (n: (typeof sizes)[number]) => times.sizes[`${n}`], row = (show: typeof it) => sizes.map((n) => {
    const [fit, answer, , kept] = of(n).bell;
    return `| ${show(n)} | ${show(fit, n === 2000 ? 2 : 1)} | ${show(answer, 1)} | ${show(kept)} |`;
  });
  said(row(it), row(en));
  const grown = [of(8000).bell[0] / of(2000).bell[0], of(32000).bell[0] / of(8000).bell[0]].map(Math.round);
  said([`cresce di ${grown[0]} volte, poi di ${grown[1]}`], [`grows ${grown[0]} times, then ${grown[1]}`]);
  const { bell, nystroem, waves, straight } = of(32000);
  said([`imparano in ${it(nystroem[0], 1)} secondi e sbagliano il ${it(nystroem[2], 1)}%`, `sbaglia il ${it(bell[2], 1)}%, 300 onde il ${it(waves[2], 1)}%`, "32.000 × 32.000 = 1.024.000.000"], [`learn in ${en(nystroem[0], 1)} seconds and get ${en(nystroem[2], 1)}%`, `gets ${en(bell[2], 1)}% wrong, 300 waves ${en(waves[2], 1)}%`, "32,000 × 32,000 = 1,024,000,000"]);
  const { softer } = times;
  assert.deepEqual([softer.C, softer.size], [0.1, 32000]);
  said([`con C = 0,1 la campana intera scende al ${it(softer.bell, 1)}%, Nyström al ${it(softer.nystroem, 1)}%`], [`with C = 0.1 the whole bell goes down to ${en(softer.bell, 1)}%, Nyström to ${en(softer.nystroem, 1)}%`]);
  near(straight[2], 50, 3);
  assert.equal(32_000 ** 2, 1_024_000_000);
  assert.deepEqual([500_000 ** 2, 3000 ** 2 / 1000 ** 2, 36 * FOLDS], [250e9, 9, 180]);
});

test("ridge, from the days", () => {
  const force = SIX.x.map((day, i) => (SIX.y[i] - 4 * day) / 5.2);
  near(sum(force.map((f, i) => f * SIX.x[i])), 4);
  assert.ok(force.every((f) => Math.abs(f) > 1e-6));
  assert.deepEqual([SIX.x[0], SIX.y[0]], [-1.6, -12]);
  said([`(-12 + 6,4) / 5,2 = ${it(force[0], 2).replace("−", "-")}`], [`(-12 + 6.4) / 5.2 = ${en(force[0], 2)}`]);
});

test("the program in the text, over 200 splits", () => {
  assert.deepEqual([cancer.rows, cancer.columns, cancer.splits], [569, 30, 200]);
  const program = (locale: "it" | "en") => /```python ([\s\S]*?)```/.exec(TEXT[locale])![1];
  assert.equal(program("it"), program("en"));
  const [straight, curved] = cancer.first, [a, b] = cancer.medians;
  assert.equal(a, b);
  assert.ok(program("it").includes(`# linear ${straight} wrong out of 369 # rbf ${curved} wrong out of 369`));
  said([`la mediana è ${a} sbagli per tutti e due. Il confine dritto vince ${cancer.straightWins} volte, la campana ${cancer.bellWins}`], [`the median is ${a} mistakes for both. The straight border wins ${cancer.straightWins} times, the bell ${cancer.bellWins}`]);
  assert.ok(TEXT.it.includes(cancer.with.slice(0, 2).join(", ")));
});
