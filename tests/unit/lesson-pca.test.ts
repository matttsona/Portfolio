// The lesson "PCA": its calculations, and the numbers in its two texts against the code. The same numbers were worked out
// by a second program, with NumPy and scikit-learn (counts-pca.py): here the two are compared.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { test } from "node:test";
import { a, b, covariance, dot, mean, start, turn, unit } from "../../src/contents/learn/lessons/pca/model.ts";
import {
  arrowAt, back, bestCut, centred, CITIES, column, directions, facing, FROM_MEAN, gapOf, GAPS, MALE, means, MONTHS, PAIR, PENGUINS, SCORES, shadowsAt, shareOf, split, spread, tableOf, total, TWO, WRITTEN, YEAR,
} from "../../src/contents/learn/lessons/pca/samples.ts";
import svm from "../../src/contents/learn/lessons/svm/data/penguins.json" with { type: "json" };
import counts from "./counts-pca.json" with { type: "json" };

/** A lesson's text as the reader finds it: the marks out, the signs plain. */
const textOf = (locale: string) => readFileSync(resolve(import.meta.dirname, `../../src/contents/learn/lessons/pca/${locale}.mdx`), "utf-8")
  .replace(/<\/?(Term|Concept)[^>]*>/g, "").replace(/\s+/g, " ").replaceAll("’", "'").replaceAll("−", "-");
const TEXT = { it: textOf("it"), en: textOf("en") };
function said(it: string[], en: string[]): void {
  for (const [locale, phrases] of [["it", it], ["en", en]] as const) for (const phrase of phrases) assert.ok(TEXT[locale].includes(phrase), `${locale}.mdx does not say "${phrase}"`);
}
const it = (n: number, digits = 0) => new Intl.NumberFormat("it", { minimumFractionDigits: digits, maximumFractionDigits: digits, useGrouping: "always" }).format(n);
const en = (n: number, digits = 0) => new Intl.NumberFormat("en", { minimumFractionDigits: digits, maximumFractionDigits: digits }).format(n);
const near = (value: number, expected: number, tolerance = 1e-9) => assert.ok(Math.abs(value - expected) <= tolerance, `${value} is not ${expected}`);
const city = (name: string) => {
  const found = CITIES.findIndex(({ it }) => it === name);
  assert.notEqual(found, -1, name);
  return found;
};
/** The angle of the widest shadows, exactly. */
const angleOf = (rows: number[][]) => {
  const [x, y] = directions(tableOf(rows))[0].weights;
  return ((Math.atan2(y, x) * 180) / Math.PI + 180) % 180;
};
const last = <T>(values: Iterable<T>) => [...values].at(-1)!;
const { again } = counts;

test("by hand: the widest shadows are the shortest threads, and the two always make the same", () => {
  assert.deepEqual([YEAR.length, YEAR[0].length], [60, 12]);
  const all = Array.from({ length: 180 }, (_, angle) => split(TWO, angle)), whole = all[0].held + all[0].lost;
  for (const { held, lost } of all) near(held + lost, whole);
  TWO.forEach(([x, y]) => { const [c, s] = arrowAt(77); near(x * x + y * y, (x * c + y * s) ** 2 + (y * c - x * s) ** 2); });
  assert.deepEqual(all.flatMap(({ held }, angle) => (held > 210 ? [angle] : [])), [30, 31, 32, 33, 34]);
  const best = all.reduce((most, { held }, angle) => (held > all[most].held ? angle : most), 0);
  assert.equal(best, 32);
  near(all[122].held, all[32].lost);
  const { held, lost } = all[32], numbers = (show: typeof it) => [show(held, 1), show(lost, 1), show(whole, 1), show((100 * held) / whole, 1), show((100 * lost) / whole, 1)];
  const [i, e] = [numbers(it), numbers(en)];
  said([`A 32° la varianza delle ombre è ${i[0]} e la media dei fili al quadrato ${i[1]}`, `fanno insieme sempre ${i[2]}`, `tiene ${i[0]} su ${i[2]}, cioè il ${i[3]}%`, `il ${i[4]}% della varianza`], [`At 32° the variance of the shadows is ${e[0]} and the mean of the squared threads ${e[1]}`, `always make ${e[2]} together`, `holds ${e[0]} out of ${e[2]}, which is ${e[3]}%`, `${e[4]}% of the variance`]);
  // The line of regression: another one, through the same centre.
  const slope = covariance(column(TWO, 0), column(TWO, 1)) / covariance(column(TWO, 0), column(TWO, 0)), regression = (Math.atan(slope) * 180) / Math.PI, exact = angleOf(TWO);
  near(slope, again.slope, 1e-4);
  near(exact, again.angle, 2e-3);
  means(TWO).forEach((middle) => near(middle, 0));
  said([`la sua retta è a ${it(regression, 1)}°`, `la retta è a ${it(exact, 1)}°`], [`its line is at ${en(regression, 1)}°`, `the line is at ${en(exact, 1)}°`]);
});

test("four points: the table, the arrow that settles, the direction that holds least", () => {
  assert.deepEqual([mean(a), mean(b)], [10, 20]);
  assert.deepEqual(centred(a.map((value, i) => [value, b[i]])), [[3, 4], [5, 0], [-5, 0], [-3, -4]]);
  const table = [[covariance(a, a), covariance(a, b)], [covariance(b, a), covariance(b, b)]];
  assert.deepEqual(table, [[17, 6], [6, 8]]);
  assert.deepEqual(table.map((row) => dot(row, [2, 1])), [40, 20]);
  assert.deepEqual(table.map((row) => dot(row, [-1, 2])), [-5, 10]);
  const run = [...turn(table, start)];
  assert.equal(run.length, 6);
  near(run.at(-1)!.stretch, 20, 1e-3);
  near(run[0].stretch, Math.hypot(17 * 3 - 6, 6 * 3 - 8) / Math.hypot(3, 1));
  near(run.at(-1)!.moved[0] / run.at(-1)!.moved[1], 2, 0.01);
  for (const from of [[-1, 2], [1, -2]]) near(last(turn(table, from)).stretch, 5);
  assert.equal([...turn(table, [0, 1])].length, 7);
  near(last(turn(table, [0, 1])).stretch, 20, 1e-3);
  const [first, second] = directions(table);
  near(first.held, 20);
  near(second.held, 5);
  near(dot(first.weights, second.weights), 0);
  // Every shadow squared is 20 and every thread squared 5, so are their means; and any arrow holds 20p² + 5q².
  const rows = centred(a.map((value, i) => [value, b[i]]));
  rows.forEach((row) => near(dot(row, unit([2, 1])) ** 2, 20));
  for (let angle = 0; angle < 180; angle += 7) near(split(rows, angle).held, 20 * dot(arrowAt(angle), unit([2, 1])) ** 2 + 5 * dot(arrowAt(angle), unit([-1, 2])) ** 2);
  near(dot([10, 0], unit([2, 1])), 8.9, 0.1);
  near(dot([20 - 10, 20 - 20], [0.89, 0.45]), 8.9);
  assert.deepEqual(unit([2, 1]).map((value) => value.toFixed(2)), ["0.89", "0.45"]);
  // Almost equal stretches: many more steps.
  assert.ok([...turn([[20, 0], [0, 19.5]], [1, 1])].length > 60);
  said(["in sette passi si torna alla prima", "restano (3; 4), (5; 0), (-5; 0) e (-3; -4)", "| Prima | 17 | 6 |", "| Seconda | 6 | 8 |"], ["in seven steps you are back at the first", "(3, 4), (5, 0), (-5, 0) and (-3, -4) are left", "| First | 17 | 6 |", "| Second | 6 | 8 |"]);
  for (const locale of ["it", "en"] as const) assert.match(TEXT[locale], /id="score" kind="number" answer=\{8\.9\}[\s\S]*id="tests" kind="number" answer=\{10\}/);
});

test("twelve months: the directions, their weights and what they mean", () => {
  near(total(MONTHS), YEAR[0].reduce((sum, _, j) => sum + spread(column(YEAR, j)) ** 2, 0));
  MONTHS.forEach(({ weights, held }, i) => {
    tableOf(YEAR).map((row) => dot(row, weights)).forEach((value, j) => near(value, held * weights[j], 1e-8));
    MONTHS.forEach((other, j) => near(dot(weights, other.weights), Number(i === j)));
  });
  again.weights.forEach((weights, i) => weights.forEach((value, j) => near(MONTHS[i].weights[j], value, 1e-4)));
  // The lesson's own function finds them: the first at once, the second once the first is taken away.
  const january = [1, ...Array(11).fill(0)], run = [...turn(tableOf(YEAR), january)], [first, second] = MONTHS;
  assert.equal(run.length, 6);
  near(run.at(-1)!.stretch, first.held, 0.01);
  const rest = FROM_MEAN.map((row) => { const score = dot(row, first.weights); return row.map((value, j) => value - score * first.weights[j]); });
  near(last(turn(tableOf(rest), january)).stretch, second.held, 0.01);
  const rows = (names: string[], show: typeof it) => [0, 3, 6, 9].map((j, i) => `| ${names[i]} | ${show(first.weights[j], 2)} | ${show(second.weights[j], 2)} |`);
  assert.ok(first.weights.every((weight) => weight > 0));
  const winter = [10, 11, 0, 1, 2];
  assert.ok(Math.min(...winter.map((j) => first.weights[j])) > Math.max(...first.weights.filter((_, j) => !winter.includes(j))));
  second.weights.forEach((weight, j) => assert.equal(weight > 0, j >= 3 && j <= 9));
  const [one, two] = SCORES[city("Roma")];
  said([...rows(["Gennaio", "Aprile", "Luglio", "Ottobre"], it), `Roma ha ${it(one, 1)} sulla prima direzione e ${it(two, 1)} sulla seconda`], [...rows(["January", "April", "July", "October"], en), `Rome has ${en(one, 1)} on the first direction and ${en(two, 1)} on the second`]);
  const south = back([0, -34]), nearest = SCORES.map(([x, y], i) => ({ i, far: Math.hypot(x, y + 34) })).sort((p, q) => p.far - q.far)[0].i;
  assert.equal(CITIES[nearest].it, "Canberra");
  assert.ok(south[0] - south[6] >= 10);
  said([`gennaio a ${it(south[0], 1)} °C, luglio a ${it(south[6], 1)}`], [`January at ${en(south[0], 1)} °C, July at ${en(south[6], 1)}`]);
  // The square of the demo reaches every city.
  assert.ok(SCORES.every(([x, y]) => x >= -75 && x <= 48 && y >= -40 && y <= 32));
});

test("how many to keep: shares, errors, and the city that gets worse", () => {
  again.gaps.forEach((gap, count) => near(GAPS[count], gap, 1e-4));
  again.shares.forEach((share, i) => near(shareOf(i + 1), share, 2e-6));
  assert.equal(GAPS.findIndex((gap) => gap < 0.5), 3);
  const gaps = (show: typeof it) => [3, 2, 1, 0].map((count) => show(GAPS[count], 2)), [i, e] = [gaps(it), gaps(en)], share = 100 * shareOf(2);
  const [least, most] = [Math.min, Math.max].map((pick) => pick(...CITIES.map((_, i) => gapOf(i, 2))));
  assert.ok(least > 0.1);
  near(gapOf(city("Buenos Aires"), 2), least);
  near(gapOf(city("Ulan Bator"), 2), most);
  const canberra = [0, 1].map((count) => gapOf(city("Canberra"), count));
  assert.ok(canberra[1] > canberra[0]);
  // The squares of a city never grow.
  CITIES.forEach((_, c) => { for (let count = 0, before = Infinity; count <= 12; count++) { const squares = back(SCORES[c], count).reduce((sum, value, j) => sum + (value - YEAR[c][j]) ** 2, 0); assert.ok(squares <= before + 1e-9); before = squares; } });
  // One rise and one fall: a single month, or run of equal months, above both its neighbours, December beside January.
  const tops = YEAR.map((months) => {
    const levels = months.filter((value, j) => value !== months[(j + 11) % 12]);
    return levels.filter((value, j) => value > levels.at(j - 1)! && value > levels[(j + 1) % levels.length]).length;
  });
  const single = tops.filter((count) => count === 1).length;
  said([`in ${single} città su sessanta l'anno è una sola salita e una sola discesa`], [`in ${single} cities out of sixty the year is one rise and one fall`]);
  const archive = 100 * (counts.shares[0] + counts.shares[1]);
  said(
    [`Tre: ${i[0]} °C. Con due è ${i[1]} e con una ${i[2]}.`, `l'errore è ${i[3]}`, `teniamo il ${it(share, 1)}% della varianza`, `tutte le ${it(counts.stations)} stazioni dell'archivio la quota è ${it(archive, 1)}%, e l'errore medio ${it(counts.gapOfTwo, 2)} °C`, `${i[1]} °C vanno bene`, `di ${it(least, 2)} °C, Ulan Bator di ${it(most, 2)}`, `da ${it(canberra[0], 2)} a ${it(canberra[1], 2)} °C`],
    [`Three: ${e[0]} °C. With two it is ${e[1]} and with one ${e[2]}.`, `the error is ${e[3]}`, `we hold ${en(share, 1)}% of the variance`, `all the ${en(counts.stations)} stations of the archive the share is ${en(archive, 1)}%, and the mean error ${en(counts.gapOfTwo, 2)} °C`, `${e[1]} °C is fine`, `is ${en(least, 2)} °C out on average, Ulaanbaatar ${en(most, 2)}`, `from ${en(canberra[0], 2)} to ${en(canberra[1], 2)} °C`],
  );
});

test("grams, kilos, metres: the first direction goes after the largest numbers", () => {
  const written = { ...WRITTEN, metres: PENGUINS.map(([bill, depth, flipper, mass]) => [bill, depth, flipper / 1000, mass / 1000]) };
  for (const [name, rows] of Object.entries(written)) {
    const all = directions(tableOf(rows)), top = all[0].weights.reduce((best, weight, j) => (Math.abs(weight) > Math.abs(all[0].weights[best]) ? j : best), 0), { weights } = facing(all[0], top);
    const [...expected] = again.scales[name as keyof typeof again.scales], share = expected.pop()!;
    expected.forEach((value, j) => near(weights[j], value, 1e-4));
    near(all[0].held / total(all), share, 1e-6);
    assert.equal(top, { grams: 3, kilos: 2, common: 2, metres: 0 }[name]);
  }
  WRITTEN.common[0].forEach((_, j) => near(spread(column(WRITTEN.common, j)), 1));
  const flippers = column(PENGUINS, 2), variance = (rows: number[][], j: number) => spread(column(rows, j)) ** 2, [grams, metres] = [again.scales.grams.at(-1)!, again.scales.metres[0]];
  const values = (show: typeof it) => [show(100 * grams, 2), show(variance(YEAR, 0)), show(variance(YEAR, 6)), show(Math.min(...flippers) / 1000, 2), show(Math.max(...flippers) / 1000, 2), show(variance(WRITTEN.kilos, 3), 2), show(metres, 2), show(variance(PENGUINS, 0), 1), show(variance(PENGUINS, 1), 1)];
  const [i, e] = [values(it), values(en)];
  said([`tiene il ${i[0]}% della varianza. Sembra`, `gennaio ha varianza ${i[1]} e luglio ${i[2]}`, `vanno da ${i[3]} a ${i[4]}`, `la varianza è ${i[5]}`, `con peso ${i[6]}: la sua varianza è ${i[7]}, quella della profondità ${i[8]}`], [`holds ${e[0]}% of the variance. It looks`, `January has variance ${e[1]} and July ${e[2]}`, `go from ${e[3]} to ${e[4]}`, `the variance is ${e[5]}`, `with weight ${e[6]}: its variance is ${e[7]}, that of the depth ${e[8]}`]);
});

test("what variance does not see: the sex, a missing comma, a circle", () => {
  assert.deepEqual([PENGUINS.length, MALE.length, svm.sex.length], [333, 333, 333]);
  assert.deepEqual(column(PENGUINS, 3), svm.mass);
  const wrong = Array.from({ length: 180 }, (_, angle) => bestCut(shadowsAt(PAIR, angle), MALE).wrong);
  assert.deepEqual(wrong, again.sexWrong);
  near(angleOf(PAIR), 135);
  const share = (angle: number) => { const { held, lost } = split(PAIR, angle); return (100 * held) / (held + lost); };
  assert.ok(wrong[45] <= 35 && wrong[135] > 35);
  said([`tiene solo il ${it(share(45), 1)}% della varianza, e il taglio ne sbaglia ${wrong[45]}. A 135° la quota è ${it(share(135), 1)}%, ma gli sbagli sono ${wrong[135]}`], [`holds only ${en(share(45), 1)}% of the variance, and the cut gets ${wrong[45]} wrong. At 135° the share is ${en(share(135), 1)}%, but the mistakes are ${wrong[135]}`]);
  // The first direction: Gentoo on one side, the other two species on the other. (The same penguins, in the same order.)
  assert.equal(bestCut(shadowsAt(PAIR, 135), [...svm.species].map((letter) => letter === "G")).wrong, again.gentooWrong);
  assert.equal(again.gentooWrong, 0);

  // Once each species has lost its own mean, the first direction is the one that tells the sex.
  const own = PAIR.map((row, i) => row.map((value, j) => value - mean(column(PAIR.filter((_, k) => svm.species[k] === svm.species[i]), j)))), turned = angleOf(own), left = bestCut(shadowsAt(PAIR, turned), MALE).wrong;
  near(turned, again.speciesOut[0], 0.01);
  assert.equal(Math.round(turned), 45);
  assert.equal(left, again.speciesOut[1]);
  said([`diventa quella a 45°, e il taglio ne sbaglia ${left}`], [`becomes the one at 45°, and the cut gets ${left} wrong`]);

  const comma = TWO.map((row) => [...row]), at = city("Bogotá");
  assert.equal(YEAR[at][3], 14.3);
  comma[at][1] += 143 - 14.3;
  near(angleOf(comma), again.angleWithoutComma, 2e-3);
  said([`da ${it(angleOf(TWO), 1)}° a ${it(angleOf(comma), 1)}°`], [`from ${en(angleOf(TWO), 1)}° to ${en(angleOf(comma), 1)}°`]);

  const circle = Array.from({ length: 12 }, (_, i) => arrowAt(30 * i));
  for (let angle = 0; angle < 180; angle += 11) near(split(circle, angle).held, 0.5);
});

test("the digits: the means of 200 splits, the work saved, and the program of the text", () => {
  const [two, , ten, twenty, dots, all, more] = counts.sets[0].means, first = counts.sets[0].first;
  assert.deepEqual([counts.digits, counts.columns, counts.seen, counts.new, counts.splits], [1797, 64, 900, 897, 200]);
  const rows = (names: string[], show: typeof it) => [two, ten, twenty, dots, all].map((mistakes, i) => `| ${names[i]} | ${show(mistakes, 1)} |`);
  const [short, long] = [64 * 20 + 900 * 20, 64 * 900];
  said(
    [...rows(["2 direzioni", "10 direzioni", "20 direzioni", "I 20 puntini con più varianza", "Tutte le 64 colonne"], it), "1.797 cifre", `servono 900 × 20 + 20 × 64 = ${it(short)} prodotti invece di 900 × 64 = ${it(long)}`, `con 30 di quei puntini gli errori sono ${it(more, 1)}`],
    [...rows(["2 directions", "10 directions", "20 directions", "The 20 dots with most variance", "All 64 columns"], en), "1,797 handwritten digits", `needs 900 × 20 + 20 × 64 = ${en(short)} products instead of 900 × 64 = ${en(long)}`, `with 30 of those dots the mistakes are ${en(more, 1)}`],
  );
  for (const locale of ["it", "en"] as const) for (const [count, mistakes] of [[2, first[0]], [10, first[2]], [20, first[3]], [64, first[5]]]) assert.ok(TEXT[locale].includes(`# ${count} ${mistakes} wrong out of 897`), `${locale} ${count}`);
  // On other splits the order is the same.
  const other = counts.sets[1].means;
  assert.ok([counts.sets[0].means, other].every(([, , ten, twenty, dots, all]) => all < twenty && twenty < ten && twenty < dots - 9));
  near((20 * 4) / 3, 26.67, 0.005);
  near((5 * 4) / 3, 6.67, 0.005);
});
