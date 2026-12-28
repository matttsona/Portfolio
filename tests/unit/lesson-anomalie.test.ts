// The lesson "Trovare le anomalie": its calculations, and the numbers in its two texts against the code. The same payments
// were drawn and judged by a second program, with NumPy and scikit-learn, which also ran the race (counts-anomalie.py).
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { test } from "node:test";
import { distance, local, mean, median, neighbours, score, spread, steps, usual } from "../../src/contents/learn/lessons/anomalie/model.ts";
import {
  A, alarmsAt, checkedAt, CROWDS, cutsOf, DAY, DRAWN, expected, forestScores, FRAUDS, fraud, fromCentre, gangOrder, GANG_MOST, kth, lookAt, meanCuts, METHODS, mixed, MONTH, ODD, ODDEST, onScale, ORDINARY, PAYMENTS, ranking, RULES, TABLES, TREES, walk, WEEK, WITH_ODD, withGang,
} from "../../src/contents/learn/lessons/anomalie/samples.ts";
import counts from "./counts-anomalie.json" with { type: "json" };

/** A lesson's text as the reader finds it: the marks out, the signs plain. */
const textOf = (locale: string) => readFileSync(resolve(import.meta.dirname, `../../src/contents/learn/lessons/anomalie/${locale}.mdx`), "utf-8")
  .replace(/<\/?(Term|Concept|En)\b[^>]*>/g, "").replace(/\s+/g, " ").replaceAll("’", "'").replaceAll("−", "-");
const TEXT = { it: textOf("it"), en: textOf("en") };
function said(it: string[], en: string[]): void {
  for (const [locale, phrases] of [["it", it], ["en", en]] as const) for (const phrase of phrases) assert.ok(TEXT[locale].includes(phrase), `${locale}.mdx does not say "${phrase}"`);
}
const it = (n: number, digits = 0) => new Intl.NumberFormat("it", { minimumFractionDigits: digits, maximumFractionDigits: digits, useGrouping: "always" }).format(n);
const en = (n: number, digits = 0) => new Intl.NumberFormat("en", { minimumFractionDigits: digits, maximumFractionDigits: digits }).format(n);
const near = (value: number, expected: number, tolerance = 1e-9) => assert.ok(Math.abs(value - expected) <= tolerance, `${value} is not ${expected}`);
const range = (from: number, to: number) => Array.from({ length: to - from + 1 }, (_, i) => from + i);
const { ours, race, noise, fewer } = counts;
/** Where a case comes, from the oddest. */
const placeOf = (scores: readonly number[], i: number) => ranking(scores).indexOf(i) + 1;

test("ten payments: the mean gives way to the odd ones, the median holds up to four", () => {
  const z = (values: number[], value: number) => Math.abs(value - mean(values)) / spread(values);
  assert.equal(usual.length, 9);
  assert.deepEqual([Math.min(...usual), Math.max(...usual)], [8, 14]);
  // One among ten: 3 at the most, whatever it is; two equal ones: 2.
  for (const odd of [60, 100, 1e6]) {
    assert.ok(z(mixed(usual, odd, 1), odd) < 3);
    assert.ok(z(mixed(usual, odd, 2), odd) < 2);
  }
  near(z([...Array<number>(9).fill(0), 7], 7), 3);
  near(z([...Array<number>(8).fill(0), 7, 7], 7), 2);
  const one = mixed(usual, 60, 1);
  assert.equal(median(one), 11);
  assert.equal(median(one.map((value) => Math.abs(value - 11))), 2);
  assert.equal(steps(60, one), 24.5);
  assert.equal(Math.max(...usual.map((value) => steps(value, one))), 1.5);
  assert.deepEqual(RULES, { mean: 3, median: 5 });
  // (The threshold often used: 3.5 on a scale where a typical distance is 0.6745.)
  near(3.5 / 0.6745, 5.2, 0.05);
  for (const many of range(1, 4)) for (const odd of range(60, 100)) assert.ok(steps(odd, mixed(usual, odd, many)) > 5);
  near(steps(60, mixed(usual, 60, 4)), 19.6);
  for (const odd of range(60, 100)) {
    const values = mixed(usual, odd, 5);
    near(steps(odd, values), 1);
    assert.ok(values.every((value) => steps(value, values) >= 1 && steps(value, values) < 1.15));
  }
  said(["60 sta a 49 / 2 = 24,5 distanze tipiche", "arrivano al massimo a 1,5", "sta ancora a 19,6 distanze tipiche", "uno solo non può mai superare 3", "Se sono due, e uguali, il massimo scende a 2"], ["60 is 49 / 2 = 24.5 typical distances away", "reach 1.5 at most", "is still 19.6 typical distances away", "a single one can never go above 3", "If there are two, and equal, the most drops to 2"]);
});

test("a day: each column alone finds nothing, nor does the centre", () => {
  assert.deepEqual([DAY.length, DAY.filter(([hour]) => hour < 14).length, new Set(WITH_ODD.map(String)).size], [70, 40, 71]);
  assert.deepEqual([ODD, Math.round((ODD[0] % 1) * 60)], [[8.2, 52], 12]);
  const { apart, near: far } = lookAt(ODD);
  said([`a ${it(apart[0], 1)} deviazioni nell'ora, a ${it(apart[1], 1)} negli euro, e a ${it(far, 1)} dal pagamento più vicino`], [`${en(apart[0], 1)} deviations away in the hour, ${en(apart[1], 1)} in the euros, and ${en(far, 1)} from the nearest payment`]);
  assert.ok(apart.every((value) => value < 1.5) && far > 1);
  // Among the ordinary ones nobody is so far from the others.
  const scaled = onScale(DAY);
  assert.ok(Math.max(...kth(scaled, 1)) < 0.6);
  const place = placeOf(fromCentre(WITH_ODD), 70);
  assert.deepEqual([place, ours.odd.place], [35, 1]);
  assert.equal(ours.odd.centre, place);
  onScale(WITH_ODD)[70].forEach((value, j) => near(value, ours.odd.z[j], 1e-4));
  said(["al posto 35 su 71", "mette il pagamento strano al primo posto"], ["in place 35 out of 71", "puts the odd payment in first place"]);
  // The distance that knows how hour and euros go together: here with the inverse of the two columns' correlation.
  const scaled71 = onScale(WITH_ODD), together = mean(scaled71.map(([hour, euros]) => hour * euros));
  near(together, ours.odd.correlation, 1e-3);
  assert.ok(together > 0.9);
  assert.deepEqual([placeOf(scaled71.map(([hour, euros]) => hour ** 2 + euros ** 2 - 2 * together * hour * euros), 70), ours.odd.together], [1, 1]);
  // The exercise accepts empty hours too: 13:00 for €35 is one, and the mean of the hours is close.
  const lunch = lookAt([13, 35]);
  assert.ok(lunch.apart.every((value) => value < 1.5) && lunch.near > 1 && DAY.every(([hour]) => Math.abs(hour - 13) > 0.5));
  // The centre is at an hour without payments.
  const middle = mean(DAY.map(([hour]) => hour));
  assert.ok(DAY.every(([hour]) => Math.abs(hour - middle) > 2));
});

test("random cuts: few for the odd one, many for the others", () => {
  assert.equal(TREES, 100);
  const odd = meanCuts(ODD), ordinary = meanCuts(ORDINARY), all = WITH_ODD.map((who) => mean(cutsOf(WITH_ODD, who, 100)));
  said([`ne richiede in media ${it(odd, 1)} e quello comune ${it(ordinary, 1)}`], [`takes ${en(odd, 1)} on average and the ordinary one ${en(ordinary, 1)}`]);
  assert.equal(ranking(all.map((cuts) => -cuts))[0], 70);
  near(ordinary, median(all), 0.1);
  // The second program, with other dice and a thousand trees.
  near(odd, ours.odd.cuts, 0.3);
  near(median(all), ours.odd.others, 0.3);
  const trees = cutsOf(WITH_ODD, ODD, 100);
  assert.deepEqual([trees[0], trees[6]], [8, 9]);
  said(["L'albero 1 ne usa 8 e l'albero 7 ne usa 9"], ["Tree 1 uses 8 and tree 7 uses 9"]);
  trees.forEach((cuts, i) => assert.equal([...walk(ODD, i + 1)].length - 1, cuts));
  const run = [...walk(ODD, 4)];
  assert.deepEqual(run.map(({ left }) => left), [71, 41, 33, 18, 1]);
  assert.equal(ranking(all.map((cuts) => score(cuts, 71)))[0], 70);
  said([`il pagamento strano prende ${it(score(odd, 71), 2)}, il più alto di tutti, e quello comune ${it(score(ordinary, 71), 2)}`], [`the odd payment scores ${en(score(odd, 71), 2)}, the highest of all, and the ordinary one ${en(score(ordinary, 71), 2)}`]);
});

test("four payments; the reference number, by exact sums, and the score", () => {
  /** The mean cuts that leave `values[i]` alone: each gap is cut in proportion to its width. */
  const exact = (values: number[], i: number): number => {
    if (values.length === 1) return 0;
    let sum = 1;
    for (let gap = 1; gap < values.length; gap++) {
      const share = (values[gap] - values[gap - 1]) / (values.at(-1)! - values[0]);
      sum += share * (i < gap ? exact(values.slice(0, gap), i) : exact(values.slice(gap), i - gap));
    }
    return sum;
  };
  near((20 - 12) / (20 - 10), 0.8);
  // Evenly spaced, the mean over the cases is the reference number.
  for (const count of [2, 4, 9, 13]) near(mean(range(1, count).map((_, i) => exact(range(1, count), i))), expected(count));
  said([`Per 71 casi è ${it(expected(71), 2)}`], [`For 71 cases it is ${en(expected(71), 2)}`]);
  near(score(expected(71), 71), 0.5);
  assert.deepEqual([DRAWN, Math.log2(DRAWN)], [256, 8]);
});

test("two crowds: the distance never finds A, LOF does until the crowd runs out", () => {
  const byDistance = range(1, 30).map((k) => placeOf(kth(CROWDS, k), A)), byRoom = range(1, 30).map((k) => placeOf(local(CROWDS, k), A));
  assert.ok(byDistance.every((place) => place > 1));
  assert.deepEqual(range(1, 30).filter((k) => byRoom[k - 1] === 1), [2, 3, 4, 5, 6, 7]);
  said(["un numero di vicini fra 2 e 7", "al posto 60 su 61"], ["between 2 and 7 neighbours", "place 60 out of 61"]);
  assert.deepEqual([byRoom[29], CROWDS.length], [60, 61]);
  assert.equal(range(0, 29).filter((i) => neighbours(CROWDS, i, 30).some(({ j }) => j === A)).length, 29);
  near(local(CROWDS, 30)[A], 1, 0.01);
  // Why: A is the thirtieth neighbour of 28 of the thirty, and the precaution puts that distance in place of the short ones.
  const rows = CROWDS.map((_, i) => neighbours(CROWDS, i, 30));
  assert.equal(range(0, 29).filter((i) => rows[i][29].j === A).length, 28);
  const roomy = (careful: boolean) => rows.map((its) => mean(its.map(({ j }, n) => (careful ? Math.max(its[n].far, rows[j][29].far) : its[n].far))));
  const against = (room: number[]) => room.map((own, i) => own * mean(rows[i].map(({ j }) => 1 / room[j])));
  const [plain, careful] = [roomy(false), roomy(true)];
  assert.deepEqual([placeOf(against(plain), A), placeOf(against(careful), A)], [2, 60]);
  assert.ok(plain[A] > 3 * median(plain.slice(0, 30)));
  near(median(careful.slice(0, 30)) / careful[A], 1, 0.05);
  for (const [k, [far, room, value]] of Object.entries(ours.crowds)) {
    assert.deepEqual([byDistance[Number(k) - 1], byRoom[Number(k) - 1]], [far, room], k);
    // (Two cases have their twentieth and twenty-first neighbours at the same distance: the programs take one each.)
    near(local(CROWDS, Number(k))[A], value, k === "20" ? 3e-3 : 1e-4);
  }
  // The oddest five by distance, at the start: all on the loose side.
  assert.ok(ranking(kth(CROWDS, 5)).slice(0, 5).every((i) => i >= 30 && i < 60));
  // The exercise: room 6 beside two neighbours with room 2.
  near(6 * mean([1 / 2, 1 / 2]), 3);
});

test("the month: alarms, frauds, and an accuracy that says nothing", () => {
  assert.deepEqual([MONTH.length, MONTH.filter((_, i) => fraud(i)).length], [PAYMENTS, FRAUDS]);
  // The page has the first ones ready: they are these.
  assert.deepEqual(ranking(forestScores(MONTH, 1)).slice(0, ODDEST.length), ODDEST);
  const [ten, twelve, twenty] = [10, 12, 20].map(alarmsAt);
  assert.deepEqual([ten.caught, twelve.caught, twelve.honest, twenty.caught], [8, 9, 3, 9]);
  assert.deepEqual(range(1, 250).filter((alarms) => alarmsAt(alarms).caught >= 9 && alarmsAt(alarms).honest <= 3), [12]);
  assert.deepEqual([alarmsAt(200).caught, alarmsAt(201).caught], [9, 10]);
  assert.deepEqual(MONTH[ODDEST[200]], [18.7, 35.1]);
  said(["solo all'allarme 201. Sono 35,10 € alle 18:42", `${it(PAYMENTS - FRAUDS)} volte su ${it(PAYMENTS)}: il ${it(100 * alarmsAt(0).accuracy, 1)}%`, `l'accuratezza scende al ${it(100 * twenty.accuracy, 1)}%`], ["at alarm 201. It is €35.10 at 18:42", `${en(PAYMENTS - FRAUDS)} times out of ${en(PAYMENTS)}: ${en(100 * alarmsAt(0).accuracy, 1)}%`, `accuracy drops to ${en(100 * twenty.accuracy, 1)}%`]);
  // Twelve are enough with this forest; not with most of the others.
  assert.ok(ours.month.nineInTwelve < 50);
  said(["Con questa foresta bastano 12 allarmi"], ["With this forest 12 alarms are enough"]);
  // The library's forests, a hundred of them, find as many; so it is not this seed.
  assert.deepEqual(ours.month.all, [ten.caught, twenty.caught]);
  const centre = ranking(fromCentre(MONTH));
  assert.deepEqual([10, 20].map((alarms) => centre.slice(0, alarms).filter(fraud).length), ours.month.centre);
  // The other shop.
  const honest = Math.round((10_000 - 10) / 100);
  assert.equal(honest, 100);
  assert.equal(Math.round((100 * 9) / (9 + honest)), 8);
});

test("the same payments, drawn by the second program", () => {
  const total = (rows: readonly (readonly number[])[]) => rows.flat().reduce((sum, value) => sum + value, 0);
  [WITH_ODD, CROWDS, MONTH, WEEK, withGang(GANG_MOST).slice(WEEK.length)].forEach((rows, i) => near(total(rows), ours.sums[i], 2e-3));
});

const NAMES = Object.keys(race) as (keyof typeof race)[];
test("the race: eleven tables, and who comes first", () => {
  assert.deepEqual(TABLES.map(({ id }) => id), NAMES);
  for (const table of TABLES) {
    const its = race[table.id];
    assert.deepEqual([table.rows, table.columns, table.odd], [its.rows, its.columns, its.odd]);
    assert.ok(its.rows < 50_000 && its.odd / its.rows < 0.1);
    for (const method of METHODS) {
      assert.equal(table.found[method].length, 30);
      near(table.found[method][9], its.found[method], 0.5);
    }
    assert.equal(checkedAt(table, 10), table.odd);
  }
  const first = (method: (typeof METHODS)[number]) => NAMES.filter((name) => METHODS.every((other) => other === method || race[name].found[other] < race[name].found[method]));
  assert.deepEqual([first("column"), first("kth")], [["blocks"], ["waves"]]);
  // Over the whole queue: the wines go to LOF and the scans to the forest, by both measures.
  const best = (scores: Record<(typeof METHODS)[number], number>) => METHODS.filter((method) => scores[method] === Math.max(...Object.values(scores)));
  for (const measure of ["roc", "precision"] as const) assert.deepEqual([best(race.wine[measure]), best(race.scans[measure]), best(race.blocks[measure])], [["local"], ["forest"], ["column"]], measure);
  said(["con i vini vince il LOF e con le cifre scansionate la foresta"], ["LOF wins with the wines and the forest with the scanned digits"]);
  // At random: the last two of LOF's are close to it.
  for (const name of NAMES) near(race[name].chance, race[name].odd ** 2 / race[name].rows, 0.01);
  said([`contro circa ${it(race.trees.chance)} e ${it(race.scans.chance)}`], [`against about ${en(race.trees.chance)} and ${en(race.scans.chance)}`]);
  // Kinds thinned out by whoever prepared the table: how many UCI's own file has of that kind (rows matched one by one).
  const whole = { wine: 59, waves: 1657, scans: 554, satellite: 703, pen: 1143 };
  assert.ok(Object.entries(whole).every(([name, all]) => race[name as keyof typeof whole].odd < 0.3 * all));
  assert.equal(Object.keys(whole).length, 5);
  said(["In cinque sono rari perché"], ["In five they are rare because"]);
  assert.deepEqual(first("local"), ["letters", "trees", "scans"]);
  const level = ["molecules", "satellite", "pen", "shuttle"] as const;
  assert.deepEqual(NAMES.filter((name) => first("centre").includes(name) || first("forest").includes(name)).sort(), ["wine", ...level].sort());
  assert.deepEqual([race.wine.found.centre, race.wine.odd], [3, 10]);
  for (const name of level) {
    const { found, forest } = race[name];
    assert.ok(Math.abs(found.centre - found.forest) < forest[2] - forest[1], name);
    assert.ok(Math.max(found.column, found.kth, found.local) < Math.min(found.centre, found.forest));
  }
  assert.deepEqual([race.molecules.kth["5"], race.molecules.kth["100"], race.molecules.odd], [23, 97, 97]);
  said(["trova 23 anomalie su 97, quella dal centesimo le trova tutte"], ["finds 23 anomalies out of 97, the one from the hundredth finds them all"]);
  assert.deepEqual([race.glass.found, race.glass.odd], [{ column: 1, centre: 1, kth: 1, local: 1, forest: 1 }, 9]);
  assert.equal(METHODS.reduce((least, method) => (race.satellite.found[method] < race.satellite.found[least] ? method : least)), "local");
  said([`${race.trees.found.local} su ${race.trees.odd} e ${race.scans.found.local} su ${race.scans.odd}`, "3 anomalie su 10"], [`${race.trees.found.local} out of ${race.trees.odd} and ${race.scans.found.local} out of ${race.scans.odd}`, "3 anomalies out of 10"]);
});

test("company hides: a group is seen when the neighbours are as many as the group", () => {
  const caught = (method: string, size: number, k: number) => gangOrder(method, size, k).slice(0, size).filter((i) => i >= WEEK.length).length;
  assert.deepEqual([caught("kth", 5, 5), caught("kth", 6, 5)], [5, 0]);
  assert.deepEqual([caught("kth", 12, 12), caught("kth", 12, 11)], [12, 0]);
  for (const [size, its] of Object.entries(ours.groups)) {
    for (const [k, found] of Object.entries(its.kth)) assert.equal(caught("kth", Number(size), Number(k)), found, `${size} ${k}`);
    for (const [k, found] of Object.entries(its.local)) assert.equal(caught("local", Number(size), Number(k)), found, `LOF ${size} ${k}`);
  }
  said([`ne ha trovate in media il ${it(fewer["5"][2])}%`, `Con tutte e 71, il ${it(fewer["71"][2])}%`, `con 300 vicini ne trova ${counts.neighbours["300"]}`], [`found ${en(fewer["5"][2])}% of them on average`, `With all 71, ${en(fewer["71"][2])}%`, `with 300 neighbours it finds ${counts.neighbours["300"]}`]);
});

test("noise, new habits, and the pairs of the shuttle", () => {
  const forest = (extra: "0" | "360") => noise[extra][1];
  assert.equal(race.satellite.columns, 36);
  said([`trovava in media ${it(forest("0"), 1)} anomalie su 71. Con 360 colonne in più ne trova ${it(forest("360"))}`, `Con mille alberi invece di cento risale a ${it(noise.thousand)}`], [`find ${en(forest("0"), 1)} anomalies out of 71 on average. With 360 more columns it finds ${en(forest("360"))}`, `With a thousand trees instead of a hundred it climbs back to ${en(noise.thousand)}`]);
  assert.equal(360 / (36 + 360), 10 / 11);
  said([`passa da ${it(noise["0"][0])} a ${it(noise["360"][0], 1)}`], [`goes from ${en(noise["0"][0])} to ${en(noise["360"][0], 1)}`]);
  assert.equal(ours.lunches.most[1], 0);
  assert.equal(ours.lunches.sorted.filter((alarms) => alarms === 0).length, 1);
  said([`in ${ours.lunches.over190} almeno 190 pranzi su 200`, "ma in una nessuno"], [`in ${ours.lunches.over190} of them at least 190 lunches out of 200`, "but in one, none does"]);  const { rows } = race.shuttle, pairs = (rows * (rows - 1)) / 2;
  said([`Con i ${it(rows)} casi della navetta, le coppie di casi sono più di un miliardo`, "meno di quaranta milioni"], [`With the ${en(rows)} cases of the shuttle, there are more than a billion pairs of cases`, "fewer than forty million"]);
  assert.ok(pairs > 1e9 && pairs < 1.3e9 && rows * 800 < 40e6 && rows * 800 > 39e6);
  assert.ok(counts.versions.sklearn.startsWith("1.10.0") && counts.versions.numpy === "2.5.5" && counts.versions.python.startsWith("3.13"));
  near(distance([0, 0], [3, 4]), 5);
});
