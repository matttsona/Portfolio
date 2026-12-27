// The lesson "Perché mettere insieme i modelli funziona": its calculations, and the numbers in its two texts against the
// code. The thousand draws were also worked out by a second program, in NumPy, and the rest again with scikit-learn.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { test } from "node:test";
import { ALL, draw, NAMES, SEED, SEEN, sharesFor, sharings, trial } from "../../src/contents/learn/lessons/perche-mettere-insieme/days.ts";
import { answers, bestShare, parts, together, truth, weights } from "../../src/contents/learn/lessons/perche-mettere-insieme/model.ts";
import {
  answersOf, ASIDE, compare, errorWith, FRESH, gainAt, gather, generator, GIVEN, HOURS, leftOf, majorityOf, mean, meanSquare, measure, mix, MODELS, NEW, OWN, PAIRS, rightsOf, rmse, SEEN_TRUTH, SHARE, timesDrawn, TRUTH, VOTES,
} from "../../src/contents/learn/lessons/perche-mettere-insieme/samples.ts";
import { bestCut } from "../../src/scripts/learn/kit/trees/cut.ts";
// The counts that take too long for a test, made by the script beside them (counts-perche-mettere-insieme.ts).
import counts from "./counts-perche-mettere-insieme.json" with { type: "json" };

/** A lesson's text as the reader finds it: the marks out, the signs plain. */
const textOf = (locale: string) => readFileSync(resolve(import.meta.dirname, `../../src/contents/learn/lessons/perche-mettere-insieme/${locale}.mdx`), "utf-8")
  .replace(/<\/?(Term|Concept)[^>]*>/g, "").replace(/\s+/g, " ").replaceAll("’", "'").replaceAll("−", "-");
const TEXT = { it: textOf("it"), en: textOf("en") };
function said(it: string[], en: string[]): void {
  for (const [locale, phrases] of [["it", it], ["en", en]] as const) for (const phrase of phrases) assert.ok(TEXT[locale].includes(phrase), `${locale}.mdx does not say "${phrase}"`);
}
const it = (n: number, digits = 2) => new Intl.NumberFormat("it", { minimumFractionDigits: digits, maximumFractionDigits: digits }).format(n);
const en = (n: number, digits = 2) => new Intl.NumberFormat("en", { minimumFractionDigits: digits, maximumFractionDigits: digits }).format(n);
const near = (value: number, expected: number, tolerance = 0.005) => assert.ok(Math.abs(value - expected) <= tolerance + 1e-9, `${value} is not ${expected}`);
const [first, second] = counts.sets, [LINE, NEIGHBOURS, TREE, FOREST, BOOSTING] = MODELS.map((_, i) => i);

test("a real day, and the error in two parts", () => {
  const own = trial(SEED), at = own.fresh.findIndex(({ x }) => x[0] === 26.6 && x[1] === 84);
  assert.deepEqual([...NAMES.map((name) => Math.round(own.given[name][at])), Math.round(own.fresh[at].y)], [...answers, truth]);
  assert.deepEqual(weights, [1, 1, 1]);
  const { average, alone, apart, error } = parts(answers, weights, truth);
  assert.deepEqual([average, error, ...answers.map((answer) => answer - average)], [23, 1, -1, 3, -2]);
  said([`L'11 luglio: ${it(alone)} - ${it(apart)} = 1.`, "sono -1, 3 e -2"], [`On 11 July: ${en(alone)} - ${en(apart)} = 1.`, "they are -1, 3 and -2"]);
  // The text's examples for the two goals.
  const beaten = parts([24, 26, 21], weights, truth), even = parts([24, 26, 22], weights, truth), agreed = parts([22, 22, 22], weights, truth);
  said([`la media è ${it(beaten.average)}, e la retta è esatta`, "con 24, 26 e 22 gli altri due"], [`the average is ${en(beaten.average)}, and the line is exact`, "with 24, 26 and 22 the other two"]);
  assert.deepEqual([even.average, even.error], [truth, 0]);
  assert.deepEqual([agreed.apart, agreed.error, agreed.alone], [0, 4, 4]);
  // Always, with any weights that are not negative.
  const random = generator(5);
  for (let i = 0; i < 500; i++) {
    const n = 1 + Math.floor(8 * random()), list = Array.from({ length: n }, () => 100 * random() - 50), shares = list.map(() => random()), t = 100 * random() - 50, all = parts(list, shares, t);
    near(all.error, all.alone - all.apart, 1e-8);
    assert.ok(all.apart >= 0);
    // The promise, for the plain distance and for the RMSE over many days.
    assert.ok(Math.abs(all.average - t) <= together(list.map((x) => Math.abs(x - t)), shares) + 1e-9);
    const lists = list.map(() => Array.from({ length: 12 }, () => 9 * random())), days = lists[0].map(() => 9 * random()), sum = shares.reduce((a, b) => a + b, 0);
    assert.ok(rmse(mix(lists, shares.map((share) => share / sum)), days) <= together(lists.map((one) => rmse(one, days)), shares) + 1e-9);
  }
  assert.deepEqual(parts(answers, [0, 1, 0], truth), { average: 26, alone: 4, apart: 0, error: 4 });
  assert.equal(together([1, 4, 4], weights), 3);
});

test("the lesson's draw: its files, the table, the days on which the average is nearer", () => {
  const { seen, fresh, models, given } = trial(SEED);
  assert.deepEqual([ALL.length, seen.length, fresh.length, SEEN], [352, 200, 152, 200]);
  assert.deepEqual([models.neighbours.setting + 1, models.tree.setting + 1], [3, 8]);
  NAMES.forEach((name, m) => given[name].forEach((value, i) => near(value, GIVEN[m][i], 0.0006)));
  fresh.forEach(({ y }, i) => near(y, NEW[i], 0.0006));
  [LINE, TREE].forEach((m, k) => {
    models[NAMES[m]].own.forEach((value, i) => near(value, OWN[k][i], 0.0006));
    models[NAMES[m]].aside.forEach((value, i) => near(value, ASIDE[k][i], 0.0006));
  });
  const three = GIVEN.slice(0, 3), average = mix(three), names = { it: ["Retta", "Vicini", "Albero", "Media dei tre"], en: ["Line", "Neighbours", "Tree", "Average of the three"] };
  const lists = [...three, average], errors = lists.map((list) => rmse(list, NEW));
  said(errors.map((error, i) => `| ${names.it[i]} | ${it(error)} |`), errors.map((error, i) => `| ${names.en[i]} | ${en(error)} |`));
  const nearer = NEW.map((y, i) => three.filter((list) => Math.abs(average[i] - y) < Math.abs(list[i] - y)).length);
  const [all, two] = [nearer.filter((n) => n === 3).length, nearer.filter((n) => n >= 2).length], same = NEW.filter((y, i) => new Set(three.map((list) => list[i] > y)).size === 1).length;
  said([`solo ${all} volte su 152. In ${two} giorni`, `in ${same} dei nostri 152`], [`only ${all} times out of 152. On ${two} days`, `on ${same} of our 152`]);
  const worst = lists.map((list) => Math.max(...list.map((value, i) => Math.abs(value - NEW[i]))));
  said([`sbaglia di ${it(worst[3], 1)} mila bici; la retta arriva a ${it(worst[0], 1)}, i vicini a ${it(worst[1], 1)}, l'albero a ${it(worst[2], 1)}`], [`off by ${en(worst[3], 1)} thousand bikes; the line gets to ${en(worst[0], 1)}, the neighbours to ${en(worst[1], 1)}, the tree to ${en(worst[2], 1)}`]);
  // On no day is it further than the furthest of the three.
  NEW.forEach((y, i) => assert.ok(Math.abs(average[i] - y) <= Math.max(...three.map((list) => Math.abs(list[i] - y))) + 1e-9));
  said([`il migliore dei tre in ${first.wins.equalBest}.`], [`the best of the three in ${first.wins.equalBest}.`]);
  assert.ok(Math.abs(first.wins.equalBest - second.wins.equalBest) < 20);
});

test("two models: how alike their errors are", () => {
  const pairs = [[LINE, TREE], [LINE, NEIGHBOURS], [NEIGHBOURS, TREE], [FOREST, BOOSTING]].map(([a, b]) => compare(a, b)), [, , weak, strong] = pairs;
  assert.ok(pairs.slice(0, 3).every(({ average }) => average > strong.average));
  assert.ok(strong.average > strong.errors[1] && strong.errors[1] < strong.errors[0]);
  said([`sbaglia di ${it(strong.average)}: meno`, `il boosting da solo fa già ${it(strong.errors[1])}`, `una somiglianza di ${it(strong.alike)}`, `in ${strong.same} giorni su 152`, `si somigliano ${it(weak.alike)}: insieme passano da ${it(weak.errors[0])}, il migliore dei due, a ${it(weak.average)}`],
    [`is off by ${en(strong.average)}: less`, `the boosting by itself already gets ${en(strong.errors[1])}`, `a likeness of ${en(strong.alike)}`, `on ${strong.same} days out of 152`, `have a likeness of ${en(weak.alike)}: together they go from ${en(weak.errors[0])}, the better of the two, to ${en(weak.average)}`]);
});

test("the floor, and the two exercises with invented numbers", () => {
  near(leftOf(4, 0.15, 10), 0.94, 1e-9);
  assert.ok(leftOf(4, 0.2, 10) > 1 && leftOf(4, 0.25, 1000) > 1);
  near(leftOf(9, 0.6, 1e9), 5.4, 1e-6);
  near(leftOf(9, 0.6, 100), 5.436, 1e-9);
  // Errors made on purpose: equally large, equally alike.
  const random = generator(9), bell = () => Math.sqrt(-2 * Math.log(1 - random())) * Math.cos(2 * Math.PI * random()), sums = Array.from({ length: 40_000 }, () => {
    const shared = bell();
    return mean(Array.from({ length: 6 }, () => 2 * (Math.sqrt(0.3) * shared + Math.sqrt(0.7) * bell())));
  });
  near(meanSquare(sums), leftOf(4, 0.3, 6), 0.05);
  const two = (a: number, b: number, alike: number) => Math.sqrt((a * a + b * b + 2 * alike * a * b) / 4);
  near(two(2, 2, 0.4), 2 * (1 - gainAt(0.4)), 1e-9);
  said([`toglie il ${it(100 * (1 - leftOf(1, 0.95, 2)), 1)}% dell'errore al quadrato, cioè l'${it(100 * gainAt(0.95), 1)}% dell'errore`, `/ 4 = ${it(two(2.5, 2.6, 0.6) ** 2, 1)}, e la radice è ${it(two(2.5, 2.6, 0.6))}`, `la media fa ${it(two(2.5, 4.4, 0.4))}`], [`takes away ${en(100 * (1 - leftOf(1, 0.95, 2)), 1)}% of the squared error, which is ${en(100 * gainAt(0.95), 1)}% of the error`, `/ 4 = ${en(two(2.5, 2.6, 0.6) ** 2, 1)}, and the square root is ${en(two(2.5, 2.6, 0.6))}`, `the average gets ${en(two(2.5, 4.4, 0.4))}`]);
  // The condition on two models: m2 + 2c < 3 m1.
  for (let i = 0; i < 300; i++) {
    const m1 = random(), m2 = m1 + 3 * random(), c = (2 * random() - 1) * Math.sqrt(m1 * m2);
    if (Math.abs(m2 + 2 * c - 3 * m1) > 1e-9) assert.equal((m1 + m2 + 2 * c) / 4 < m1, m2 + 2 * c < 3 * m1);
  }
  assert.equal((196 + 188) / 2 - 150, 42);
  for (const locale of ["it", "en"] as const) assert.match(TEXT[locale], /id="floor" kind="number" answer=\{5\.4\}[\s\S]*id="planes" kind="number" answer=\{42\}/);
});

test("the pairs over many draws", () => {
  assert.deepEqual([PAIRS.length, PAIRS.filter(({ a, b }) => a === b).length], [13, 3]);
  assert.ok(PAIRS.every(({ a, b, draws }) => draws === (a === b ? 1000 : 300)));
  const loses = PAIRS.filter(({ onBest }) => onBest[1] < -0.1), of = (a: number, b: number) => PAIRS.find((pair) => pair.a === a && pair.b === b)!;
  assert.deepEqual(loses.map(({ a, b }) => `${a}${b}`).sort(), ["03", "04", "23", "24"]);
  // The dashed line: on it or a little above, in both sets of draws.
  for (const { alike, onMean } of [...first.five.pairs, ...first.copies, ...second.five.pairs, ...second.copies]) assert.ok(onMean[1] > gainAt(alike[1]) - 0.004 && onMean[1] < gainAt(alike[1]) + 0.03);
  const { alike, onMean, onBest } = of(LINE, BOOSTING), { errors } = first.five;
  said([`si somigliano poco, ${it(alike[1])}, e contro l'errore medio guadagnano il ${it(100 * onMean[1], 1)}%. Però il boosting da solo sbaglia ${it(errors[BOOSTING][1])} e la retta ${it(errors[LINE][1])}: farli contare uguale gli fa perdere il ${it(-100 * onBest[1], 1)}%`],
    [`are not very alike, ${en(alike[1])}, and against their mean error they gain ${en(100 * onMean[1], 1)}%. But the boosting by itself is off by ${en(errors[BOOSTING][1])} and the line by ${en(errors[LINE][1])}: making them count the same costs it ${en(-100 * onBest[1], 1)}%`]);
});

test("in parallel and in a row: bias and variance", () => {
  // The fast tree of the demo is the one of the other lessons.
  for (let seed = 1; seed <= 60; seed++) {
    const random = generator(seed), values = measure(random), times = timesDrawn(random), rows = HOURS.flatMap((hour, i) => Array.from({ length: times[i] }, () => ({ x: [hour], y: values[i] })));
    const { k, t } = bestCut(rows, rows.map(({ y }) => y))!, sides = [false, true].map((side) => mean(rows.filter(({ x }) => x[k] >= t === side).map(({ y }) => y)));
    answersOf("stump", values, times).forEach((value, i) => near(value, sides[+(HOURS[i] >= t)], 1e-9));
  }
  assert.deepEqual([HOURS.length, TRUTH.length, SHARE], [48, 48, 0.3]);
  // The script's days start with the demo's.
  const demo = [...gather("stump", "row", 50)];
  near(demo.at(-1)!.variance, counts.invented[0]["stump row"].at(-1)![1], 0.1);
  const names = { line: ["Retta", "Line"], stump: ["Ceppo", "Stump"], whole: ["Albero intero", "Whole tree"] }, [days, more] = counts.invented;
  for (const base of ["line", "stump", "whole"] as const) {
    const cells = (["alone", "parallel", "row"] as const).map((way) => days[`${base} ${way}`].at(-1)!), row = (write: typeof it) => cells.map((pair) => pair.map((value) => write(value)).join(" + ")).join(" | ");
    said([`| ${names[base][0]} | ${row(it)} |`], [`| ${names[base][1]} | ${row(en)} |`]);
    for (const way of ["alone", "parallel", "row"] as const) days[`${base} ${way}`].at(-1)!.forEach((value, i) => near(value, more[`${base} ${way}`].at(-1)![i], 0.05));
  }
  const row = days["stump row"], bold = counts.bold.at(-1)!;
  // One line of a draw, on many more days (two thousand give from 0.89 to 0.91); and the stumps in a row, past fifty.
  const copy = gather("line", "parallel", 1, { days: 80_000 }).next().value!.variance, far = [...gather("stump", "row", 85, { days: 2000 })];
  assert.ok(far[69].variance < days["stump alone"][0][1] && far[84].variance > days["stump alone"][0][1]);
  assert.deepEqual([days["stump alone"].length, row.length], [1, 50]);
  said([`${it(row[0][1])} dopo il primo ceppo, ${it(row[49][1])} dopo cinquanta`, `a cinquanta sarebbe già ${it(bold[1])}`, "verso ottanta la raggiunge", `di una di queste rette è circa ${it(copy)}`, `Il bias, ${it(days["line parallel"][49][0])},`], [`${en(row[0][1])} after the first stump, ${en(row[49][1])} after fifty`, `at fifty it would already be ${en(bold[1])}`, "at about eighty it catches up", `of one of these lines is about ${en(copy)}`, `The bias, ${en(days["line parallel"][49][0])},`]);
  assert.ok(row[49][1] < days["stump alone"][0][1] && bold[1] > days["stump alone"][0][1]);
  // On the bikes.
  const [line, neighbours, tree] = first.copies;
  said([`dell'albero passa da ${it(tree.alone[1])} a ${it(tree.many[1])}, quello dei vicini da ${it(neighbours.alone[1])} a ${it(neighbours.many[1])}, quello della retta da ${it(line.alone[1])} a ${it(line.many[1])}`], [`of the tree goes from ${en(tree.alone[1])} to ${en(tree.many[1])}, that of the neighbours from ${en(neighbours.alone[1])} to ${en(neighbours.many[1])}, that of the line from ${en(line.alone[1])} to ${en(line.many[1])}`]);
});

test("the votes", () => {
  const right = (votes: string) => majorityOf(votes).filter(Boolean).length;
  assert.deepEqual([rightsOf(VOTES), right(VOTES)], [[3, 3, 3], 4]);
  assert.deepEqual([rightsOf("111001101011001"), right("111001101011001")], [[3, 3, 3], 2]);
  near((0.9 + 0.4 + 0.45) / 3, 0.58);
});

test("the weight of the tree, and weights over a thousand draws", () => {
  const aside = bestShare(ASIDE[0], ASIDE[1], SEEN_TRUTH), own = bestShare(OWN[0], OWN[1], SEEN_TRUTH), fresh = bestShare(FRESH[0], FRESH[1], NEW);
  assert.deepEqual([aside.share, own.share], [0.55, 1]);
  near(Math.sqrt(aside.error), errorWith(ASIDE, SEEN_TRUTH, aside.share), 1e-9);
  said([`È ${it(aside.share)}, il fondo della curva dei giorni messi da parte`, `Sui nuovi ${it(aside.share)} dà ${it(errorWith(FRESH, NEW, aside.share))}, e il meglio possibile era ${it(Math.sqrt(fresh.error))}`, `lì sbaglia di ${it(Math.sqrt(own.error))}`, `da parte sbagliava di ${it(errorWith(ASIDE, SEEN_TRUTH, 1))}`],
    [`It is ${en(aside.share)}, the bottom of the curve of the days set aside`, `On the new ones ${en(aside.share)} gives ${en(errorWith(FRESH, NEW, aside.share))}, and the best possible was ${en(Math.sqrt(fresh.error))}`, `there it is off by ${en(Math.sqrt(own.error))}`, `set aside it was off by ${en(errorWith(ASIDE, SEEN_TRUTH, 1))}`]);
  assert.equal(sharings(3).length, 231);
  // The quick way to the best shares, against the long one.
  const { seen } = draw(2), lists = [1, 2, 3].map((k) => seen.map(({ y }, i) => y + Math.sin(k * i) * k)), best = sharesFor(lists, seen), y = seen.map((row) => row.y);
  for (const shares of sharings(3)) assert.ok(rmse(mix(lists, shares), y) >= rmse(mix(lists, best), y) - 1e-9);
  const rows = [first.picked, first.equal, first.learnt, first.wrong], names = { it: ["Un modello solo: il migliore sui giorni messi da parte", "Media a pesi uguali", "Pesi dai giorni messi da parte", "Pesi dai giorni già visti"], en: ["One model only: the best on the days set aside", "Average with equal weights", "Weights from the days set aside", "Weights from the days already seen"] };
  said(rows.map((row, i) => `| ${names.it[i]} | ${it(row[1])} | ${it(row[0])} e ${it(row[2])} |`), rows.map((row, i) => `| ${names.en[i]} | ${en(row[1])} | ${en(row[0])} and ${en(row[2])} |`));
  const { wins, apartFrom, five } = first;
  said([`in ${1000 - wins.learntEqual} su 1000`, `vincono ${wins.learntEqual} volte su 1000`, `distano di solito ${it(apartFrom.learntEqual[1])}`, `si sposta di ${it(apartFrom.equal)}`], [`in ${1000 - wins.learntEqual} out of 1,000`, `win ${wins.learntEqual} times out of 1,000`, `usually ${en(apartFrom.learntEqual[1])} apart`, `moves by ${en(apartFrom.equal)}`]);
  said([`errore mediano ${it(five.picked[1])}, la media uguale di cinque ${it(five.equal[1])}, i pesi imparati ${it(five.learnt[1])}. La media uguale batte quel modello ${five.wins.equalPicked} volte, i pesi imparati ${five.wins.learntPicked}.`],
    [`median error of ${en(five.picked[1])}, the equal average of five ${en(five.equal[1])}, the learnt weights ${en(five.learnt[1])}. The equal average beats that model ${five.wins.equalPicked} times, the learnt weights ${five.wins.learntPicked}.`]);
  said([`i pesi imparati le danno di solito ${it(first.right[0][1])}.`], [`the learnt weights usually give it ${en(first.right[0][1])}.`]);
  assert.ok(second.right[0][1] === first.right[0][1] && first.errors[0][1] > first.errors[1][1] && first.errors[0][1] > first.errors[2][1]);
  // The bottom of the demo's middle curve, and the step after it: the same to two decimals, the others not.
  const read = (share: number) => en(errorWith(ASIDE, SEEN_TRUTH, share));
  assert.deepEqual([0.45, 0.5, 0.55, 0.6, 0.65].map((share) => read(share) === read(0.55)), [false, false, true, true, false]);
  // The other thousand, and the other three hundred, say the same.
  for (const set of [first, second]) {
    assert.ok(set.wins.learntEqual > 750 && set.wins.wrongEqual < 250 && set.learnt[1] < set.equal[1] && set.equal[1] < set.wrong[1] && set.wrong[1] < set.picked[1]);
    assert.ok(set.five.wins.equalPicked < 70 && set.five.wins.learntPicked > 220 && set.five.learnt[1] < set.five.picked[1] && set.five.picked[1] < set.five.equal[1]);
  }
});
