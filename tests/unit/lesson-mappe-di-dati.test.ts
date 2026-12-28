// The lesson "Mappe di dati": its calculations, and the numbers in its two texts against the code. The slow counts (many
// draws, UMAP, the clusters) were made by a second program with scikit-learn and umap-learn (counts-mappe.py), which also
// made the lesson's own maps again: here the two are compared.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { test } from "node:test";
import { around } from "../../src/contents/learn/lessons/mappe-di-dati/around.ts";
import { gap, slope, weights } from "../../src/contents/learn/lessons/mappe-di-dati/fast.ts";
import { a, b, c, descend, divergence, heard, listen, nearness, pairsOf, perplexity, pulls, squared, totalOf, widthFor, type Place } from "../../src/contents/learn/lessons/mappe-di-dati/model.ts";
import { ringAgreement, ringMap } from "../../src/contents/learn/lessons/mappe-di-dati/ring.ts";
import { digitMap, keptOf, noiseKept, noiseMap, threeMap } from "../../src/contents/learn/lessons/mappe-di-dati/running.ts";
import { between, DIGIT, DIGITS, kept, nearest, NOISE, placesOf, RATE, SCATTERED, shadows, shapeOf, sixOf, STEPS, three } from "../../src/contents/learn/lessons/mappe-di-dati/samples.ts";
import counts from "./counts-mappe.json" with { type: "json" };

/** A lesson's text as the reader finds it: the marks out, the signs plain. */
const textOf = (locale: string) => readFileSync(resolve(import.meta.dirname, `../../src/contents/learn/lessons/mappe-di-dati/${locale}.mdx`), "utf-8")
  .replace(/<\/?(Term|Concept)[^>]*>/g, "").replace(/\s+/g, " ").replaceAll("’", "'").replaceAll("−", "-");
const TEXT = { it: textOf("it"), en: textOf("en") };
function said(it: string[], en: string[]): void {
  for (const [locale, phrases] of [["it", it], ["en", en]] as const) for (const phrase of phrases) assert.ok(TEXT[locale].includes(phrase), `${locale}.mdx does not say "${phrase}"`);
}
const it = (n: number, digits = 0) => new Intl.NumberFormat("it", { minimumFractionDigits: digits, maximumFractionDigits: digits, useGrouping: "always" }).format(n);
const en = (n: number, digits = 0) => new Intl.NumberFormat("en", { minimumFractionDigits: digits, maximumFractionDigits: digits }).format(n);
const near = (value: number, expected: number, tolerance = 1e-9) => assert.ok(Math.abs(value - expected) <= tolerance, `${value} is not ${expected}`);
const last = <T>(values: Iterable<T>) => {
  let end: T | undefined;
  for (const value of values) end = value;
  return end!;
};
const ROWS = a.map((_, i) => [a[i], b[i], c[i]]);

test("four points on a sheet: five distances right, or none very wrong, never less than 17%", () => {
  const five = sixOf([[-0.5, 0], [0.5, 0], [0, 0.86], [0, -0.86]]), square = sixOf([[-0.42, -0.42], [0.42, -0.42], [0.42, 0.42], [-0.42, 0.42]]);
  assert.equal(five.filter((value) => Math.abs(value - 1) <= 0.05).length, 5);
  near(Math.max(...five), 1.72);
  assert.ok(square.every((value) => Math.abs(value - 1) <= 0.2));
  const least = (Math.SQRT2 - 1) / (Math.SQRT2 + 1), numbers = (show: typeof it) => [show(Math.max(...five), 2), show(Math.min(...square), 2), show(Math.max(...square), 2), show(least, 2), show(1 - least, 2), show((1 - least) * Math.SQRT2, 2)];
  // By brute force too: the best of many random fours, each put to the scale that suits it, is not under it.
  let seed = 5;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 20000; i++) {
    const six = sixOf(Array.from({ length: 4 }, () => [random(), random()])), least4 = Math.min(...six), most = Math.max(...six);
    assert.ok((most - least4) / (most + least4) >= least - 1e-12);
  }
  const [i, e] = [numbers(it), numbers(en)];
  said([`diventa ${i[0]}`, `con il lato di ${i[1]}`, `troppo lunghe: ${i[2]}`, `Il più piccolo e possibile è ${i[3]}`, `lati ${i[4]} e diagonali ${i[5]}`], [`becomes ${e[0]}`, `with a side of ${e[1]}`, `too long: ${e[2]}`, `The smallest possible e is ${e[3]}`, `sides ${e[4]} and diagonals ${e[5]}`]);
});

test("listening: the shares, and the perplexity each digit needs", () => {
  const heights = [0.8, 0.6, 0.1], sum = heights.reduce((all, height) => all + height);
  // (Distances that give those heights with a bell 1 wide, up to a factor, which the shares do not see.)
  const shares = listen(heights.map((height) => -2 * Math.log(height)), 1);
  shares.forEach((share, k) => near(share, heights[k] / sum));
  said([`= ${it(100 * shares[0], 1)}%`, `ricevono 40% e ${it(100 * shares[2], 1)}%`], [`= ${en(100 * shares[0], 1)}%`, `get 40% and ${en(100 * shares[2], 1)}%`]);
  near(heard(Array(8).fill(1 / 8)), 8);
  const who = (digit: number) => DIGIT.indexOf(digit), first = (digit: number) => Array.from({ length: 99 }, (_, k) => k + 2).find((perplexity) => around(who(digit), perplexity).list[0].share < 0.1);
  assert.deepEqual([0, 8, 3].map(first), [25, 57, 94]);
  said(["Allo zero basta 25, all'otto serve 57, al tre 94"], ["For the zero 25 is enough, the eight needs 57, the three 94"]);
});

test("six points: the weights, the pulls that are the slope of the divergence, the descent", () => {
  const above = pairsOf(ROWS, perplexity), pairs = above.flatMap((row, i) => row.slice(i + 1));
  near(pairs.reduce((sum, value) => sum + value, 0), 1);
  const frames = [...descend(above, SCATTERED, RATE, STEPS)], weightAt = (map: Place[], j: number) => nearness(map)[0][j] / totalOf(nearness(map));
  // The pull is minus the slope, in natural logarithms: checked by moving each number a little.
  const start = SCATTERED, pull = pulls(start, above), tiny = 1e-6;
  start.forEach((_, i) => [0, 1].forEach((axis) => {
    const moved = (by: number) => divergence(above, start.map((place, k) => (k === i ? place.map((value, d) => value + (d === axis ? by : 0)) as Place : place))) * Math.LN2;
    near(-(moved(tiny) - moved(-tiny)) / (2 * tiny), pull[i][axis], 1e-6);
  }));
  const numbers = (show: typeof it) => [100 * above[0][1], 100 * above[0][4], 100 * weightAt(SCATTERED, 4), 100 * weightAt(frames.at(-1)!.map, 4)].map((value) => show(value, 1)).concat([frames[0], frames.at(-1)!].map(({ map }) => show(divergence(above, map), 2)));
  const [i, e] = [numbers(it), numbers(en)];
  assert.equal(frames.at(-1)!.step, 40);
  said([`La coppia 1–2 pesa ${i[0]}%, la coppia 1–5 appena ${i[1]}%`, `pesa ${i[1]}% nei dati e ${i[2]}% sulla mappa`, `Al giro 40 la coppia pesa ${i[3]}%`, `passa da ${i[4]} a ${i[5]} bit`, "non arriva a zero, soprattutto perché la curva sul foglio non è la campana"], [`The pair 1–2 weighs ${e[0]}%, the pair 1–5 only ${e[1]}%`, `weighs ${e[1]}% in the data and ${e[2]}% on the map`, `At round 40 the pair weighs ${e[3]}%`, `goes from ${e[4]} to ${e[5]} bits`, "does not reach zero, mostly because the curve on the sheet is not the bell"]);
  // Why not to zero: with more room it stops at the same height, with the bell on the sheet much lower.
  assert.deepEqual(counts.sixes.long, { "2": 0.0083, "3": 0.0083, "4": 0.0083 });
  assert.ok(counts.sixes.bell["2"] < counts.sixes.long["2"] / 2);
});

test("the quick sums are the slow ones", () => {
  const rows = DIGITS.slice(0, 60), quick = weights(rows, 10), slow = pairsOf(rows, 10), n = rows.length, map = Float64Array.from({ length: 2 * n }, (_, k) => Math.sin(k * 7.3)), places = placesOf(map);
  // (In a single line, i < j, and halved.)
  slow.flatMap((row, i) => row.slice(i + 1)).forEach((value, k) => near(2 * quick[k], value, 1e-8));
  near(gap(quick, map, "long"), divergence(slow, places), 1e-6);
  const down = new Float64Array(2 * n), pull = pulls(places, slow);
  slope(quick, map, "long", 1, down);
  pull.forEach((both, i) => both.forEach((value, axis) => near(-down[2 * i + axis], value, 1e-6)));
});

test("three hundred digits: the table, the same maps by scikit-learn, and the bell in place of the tail", () => {
  assert.equal(DIGITS.length, 300);
  const strangers = (map: readonly number[][]) => nearest(map as number[][], 1).filter(([j], i) => DIGIT[j] !== DIGIT[i]).length;
  const flat = shadows(DIGITS), rows: [number, number, number][] = [[NaN, 10 * kept(nearest(DIGITS, 10), flat), strangers(flat)]];
  for (const [perplexity, tail] of [[5, "long"], [30, "long"], [100, "long"], [30, "bell"]] as const) {
    const { map, bits, iteration } = last(digitMap(perplexity, tail));
    assert.equal(iteration, 500);
    rows.push([bits, 10 * keptOf(map), strangers(placesOf(map))]);
  }
  const names = { it: ["PCA, 2 direzioni", "t-SNE, perplessità 5", "t-SNE, perplessità 30", "t-SNE, perplessità 100", "Perplessità 30, con la campana"], en: ["PCA, 2 directions", "t-SNE, perplexity 5", "t-SNE, perplexity 30", "t-SNE, perplexity 100", "Perplexity 30, with the bell"] };
  rows.forEach(([, keep, wrong], k) => said([`| ${names.it[k]} | ${it(keep, 1)} | ${wrong} |`], [`| ${names.en[k]} | ${en(keep, 1)} | ${wrong} |`]));
  said([`è ${it(rows[1][0], 2)} bit con perplessità 5 e ${it(rows[3][0], 2)} con 100`], [`is ${en(rows[1][0], 2)} bits with perplexity 5 and ${en(rows[3][0], 2)} with 100`]);
  // The second program, from the same start: a chaotic descent, so the maps are alike and not the same.
  const { digits } = counts;
  near(rows[0][1], 10 * digits.pca[0], 0.01); // (two pairs exactly as far: a tie)
  assert.deepEqual([strangers(DIGITS), rows[0][2]], [digits.columns, digits.pca[1]]);
  [digits.long5, digits.long30, digits.long100, digits.bell30].forEach(([bits, keep, wrong], k) => {
    near(rows[k + 1][0], bits, 0.01);
    near(rows[k + 1][1], 10 * keep, 0.15);
    near(rows[k + 1][2], wrong, 1);
  });
  said([`accanto a un'altra cifra sono ${digits.columns}`], [`those next to another digit are ${digits.columns}`]);
  assert.deepEqual([digits.longRandom.draws, digits.umap.draws], [50, 20]);
  const ends = (values: number[], show: typeof it) => [show(10 * values[0], 1), show(10 * values.at(-1)!, 1)];
  const [i, e] = [ends(digits.longRandom.kept, it), ends(digits.longRandom.kept, en)];
  digits.umap.kept.forEach((share) => near(10 * share, 7, 0.25));
  assert.ok(digits.longRandom.kept[0] > digits.umap.kept.at(-1)! && digits.longRandom.kept[0] > digits.bellRandom.kept.at(-1)!);
  said([`con 50 partenze a caso e perplessità 30 ne restano sempre fra ${i[0]} e ${i[1]}`, `UMAP tiene circa 7 vicine su 10, un po' meno di t-SNE`, `7,8 su 10, contro 3,8`, `${it((300 * 299) / 2)} coppie`],
    [`with 50 random starts and perplexity 30, between ${e[0]} and ${e[1]} are always kept`, `UMAP keeps about 7 neighbours out of 10, a little fewer than t-SNE`, `7.8 out of 10, against 3.8`, `${en((300 * 299) / 2)} pairs`]);
});

test("the long tail gives room: the distance for the same nearness", () => {
  const bell = (nearness: number) => Math.sqrt(-Math.log(nearness)), tail = (nearness: number) => Math.sqrt(1 / nearness - 1);
  near(tail(0.1), 3);
  said([`a distanza ${it(bell(0.01), 1)}. Con l'altra curva può stare a ${it(tail(0.01), 1)}`, `già a distanza ${it(bell(0.1), 1)}. A distanza 3 la vicinanza è ${it(Math.exp(-9), 4)}`],
    [`at distance ${en(bell(0.01), 1)}. With the other curve it can sit at ${en(tail(0.01), 1)}`, `already at distance ${en(bell(0.1), 1)}. At distance 3 the nearness is ${en(Math.exp(-9), 4)}`]);
  near(0.6 + 0.5 - 0.6 * 0.5, 0.8);
  // On a map with more dimensions the bell catches up, and with 5 it is no longer the one that loses.
  const { room } = counts;
  assert.ok(room["2"].bell < room["2"].long - 0.1 && room["3"].bell < room["3"].long && room["5"].bell >= room["5"].long);
  said(["se la mappa ha 5 dimensioni invece di 2, la campana non perde più"], ["if the map has 5 dimensions instead of 2, the bell no longer loses"]);
});

test("three groups: the map shows neither the widths nor the distances", () => {
  for (const [wide, far] of [[1, 1], [3, 1], [1, 10], [3, 10]]) {
    const rows = three(wide, far), up = shapeOf(rows), down = shapeOf(placesOf(last(threeMap(wide, far)).map));
    near(up.wide / wide, 1, 0.05);
    near(up.far / far, 1, 0.05);
    near(down.wide, 1, 0.06);
    near(down.far, 1, 0.12);
    // What the reader is told: the point listens to as many, at 40 or at 400.
    const [first] = rows, others = rows.slice(1).map((row) => squared(first, row)), shares = listen(others, widthFor(others, 15));
    assert.ok(shares.slice(49).every((share) => share < 1e-6));
  }
  const { groups, show } = counts, far = groups["wide3 far10 perplexity15"].far;
  said([`in 8 casi su 10 il rapporto fra le distanze sulla mappa resta fra ${it(far[1], 2)} e ${it(far[3], 2)}`, `Con perplessità 100, il doppio dei punti di un gruppo, il rapporto sale a circa ${it(show.perplexity100.far[2])}`], [`in 8 cases out of 10 the ratio between the distances on the map stays between ${en(far[1], 2)} and ${en(far[3], 2)}`, `With perplexity 100, twice the points of a group, the ratio rises to about ${en(show.perplexity100.far[2])}`]);
  // The width of an island is in its points: 200 against 50, as scattered as each other, come out more than twice as wide.
  near(show.manyAndFew.true[2], 1, 0.05);
  assert.ok(show.manyAndFew.tsne[0] > 2 && show.manyAndFew.umap[0] > 2);
});

test("one cloud: islands that are not there", () => {
  const { noise } = counts, none = noise.groupsInColumns;
  assert.deepEqual([NOISE.length, NOISE[0].length, noise.points, noise.columns, noise.draws], [300, 50, 300, 50, 100]);
  assert.deepEqual(Object.keys(none), ["0", "2", "3"]);
  const mid = (values: number[]) => values[2], five = (share: number, show: typeof it) => show(5 * share, 1);
  assert.deepEqual([mid(noise.tsne2.groups), mid(noise.tsne5.groups), mid(noise.tsne30.groups)], [25, 15, 3]);
  assert.ok(none["0"] > 80);
  // The counter put to the test: points at random in a circle, with no map. And how close the points of a map are, against those.
  const { disc } = counts;
  assert.deepEqual([disc.draws, mid(disc.groups)], [100, 15]);
  assert.ok(disc.spacing["2"].at(-1)! < 0.7 && mid(disc.spacing["5"]) > 0.8 && disc.spacing["30"][0] > 1);
  // The lesson's own cloud keeps as many neighbours as the hundred of the count.
  for (const perplexity of [2, 5]) near(5 * noiseKept(last(noiseMap(perplexity, 1)).map), 5 * mid(noise[`tsne${perplexity}` as "tsne5"].kept5), 0.15);
  said(["Con perplessità 2 ne trova 25", "più di 8 volte su 10, non ne trova nessuno", "300 punti a caso in un cerchio, senza nessuna mappa: HDBSCAN trova 15 gruppi. Sono tanti quanti sulla mappa con perplessità 5", `sulla mappa ne resta in media ${five(mid(noise.tsne5.kept5), it)}. Per le trecento cifre sono ${five(mid(noise.digits30.kept5), it)}`, `in media ${five(mid(noise.tsne2.again5), it)} lo sono anche sulla seconda`, `ne tornano solo ${five(mid(noise.tsne30.again5), it)} su 5, con le cifre ${five(mid(noise.digits30.again5), it)}`],
    ["With perplexity 2 it finds 25", "more than 8 times out of 10, it finds none", "300 points at random in a circle, with no map at all: HDBSCAN finds 15 groups. That is as many as on the map with perplexity 5", `on average ${five(mid(noise.tsne5.kept5), en)} are left on the map. For the three hundred digits it is ${five(mid(noise.digits30.kept5), en)}`, `on average ${five(mid(noise.tsne2.again5), en)} are neighbours on the second too`, `only ${five(mid(noise.tsne30.again5), en)} out of 5 come back in the cloud, with the digits ${five(mid(noise.digits30.again5), en)}`]);
});

test("the start: eight maps of a circle made beforehand, and their agreement", () => {
  const all = Object.fromEntries(["tsne", "umap"].flatMap((method) => ["pca", "1", "2", "3"].map((start) => [`${method} ${start}`, ringAgreement(method, start)])));
  for (const [name, value] of Object.entries(counts.ring)) near(all[name], value, 3e-3); // (the noise of the one draw)
  assert.equal(ringMap("umap", "pca").length, 400);
  assert.deepEqual(Object.entries(all).filter(([, value]) => value > 0.95).map(([name]) => name), ["umap pca"]);
  const range = (method: string) => { const some = ["1", "2", "3"].map((start) => all[`${method} ${start}`]); return [Math.min(...some), Math.max(...some)]; };
  const say = (show: typeof it) => [all["umap pca"], ...range("umap"), all["tsne pca"], ...range("tsne")].map((value) => show(value, 2)), [i, e] = [say(it), say(en)];
  said([`dalla PCA: ${i[0]}. Lo stesso UMAP, partito a caso, scende fra ${i[1]} e ${i[2]}. t-SNE dalla PCA fa ${i[3]}, a caso fra ${i[4]} e ${i[5]}`], [`from the PCA: ${e[0]}. The same UMAP, started at random, drops to between ${e[1]} and ${e[2]}. t-SNE from the PCA gets ${e[3]}, at random between ${e[4]} and ${e[5]}`]);
});

test("the start, over twenty draws; the nearest kind of digit; the groups looked for on the map", () => {
  const { starts, wider, clusters, centres, kinds: all, settings } = counts, mid = (values: number[]) => values[2];
  assert.deepEqual([starts.draws, wider.draws, clusters.draws], [20, 20, 20]);
  const rows = [["tsne pca", "t-SNE, PCA", "t-SNE, PCA"], ["tsne random", "t-SNE, a caso", "t-SNE, random"], ["umap pca", "UMAP, PCA", "UMAP, PCA"], ["umap random", "UMAP, a caso", "UMAP, random"]] as const;
  const half = rows.map(([key]) => [mid(starts[`ring ${key}` as "ring tsne pca"]), mid(starts[`digits ${key}` as "ring tsne pca"])]);
  rows.forEach(([, one, other], k) => said([`| ${one} | ${half[k].map((value) => it(value, 2)).join(" | ")} |`], [`| ${other} | ${half[k].map((value) => en(value, 2)).join(" | ")} |`]));
  // Same start, not always the same winner.
  assert.ok(half[0][1] > half[2][1] && half[1][1] > half[3][1] && half[2][0] > half[0][0]);
  assert.ok([0, 1].every((data) => half[0][data] > half[1][data] && half[2][data] > half[3][data]));
  assert.ok(mid(wider.pca) - mid(wider.random) < (half[0][0] - half[1][0]) / 2);
  said(["Con 30, a t-SNE pesa molto meno"], ["With 30 it matters much less to t-SNE"]);

  const kinds = (points: readonly number[][]) => {
    const parts = Array.from({ length: 10 }, (_, digit) => points.filter((_, i) => DIGIT[i] === digit));
    return parts.map((part, d) => parts.map((other, e) => ({ e, far: d === e ? Infinity : between(part, other) })).sort((p, q) => p.far - q.far)[0].e);
  };
  const up = kinds(DIGITS), down = kinds(placesOf(last(digitMap(30, "long")).map));
  assert.deepEqual(up, centres.columns);
  // The fives: the eights over the columns, the nines on the map, by the centres. (By the mean distance of the pairs: the eights over the columns, almost never on the map.)
  const some = all["300"], every = all["1797"];
  assert.deepEqual([up[5], down[5], some.pairs[5], every.centres[5]], [8, 9, 8, 8]);
  assert.deepEqual([some.draws, some.fives, some.fivesByPairs["8"], some.right[0], some.right.at(-1), mid(every.right)], [50, { "9": 50 }, 1, 7, 8, 4]);
  said(["il più vicino ai cinque è quello dei nove, in 50 partenze a caso su 50. Nelle 64 colonne, invece, è quello degli otto", "per 7 o 8 tipi di cifra su dieci, e con tutte le 1.797 cifre solo per circa 4"], ["the nearest to the fives is the nines, in 50 random starts out of 50. Over the 64 columns it is the eights", "for 7 or 8 kinds of digit out of ten, and with all 1,797 digits only for about 4"]);

  const marks = (show: typeof it) => (["columns", "tsne", "umap"] as const).map((key) => show(mid(clusters[key].kmeans), 2)), [i, e] = [marks(it), marks(en)];
  said([`è ${i[0]} sulle 64 colonne, ${i[1]} sulla mappa di t-SNE e ${i[2]} su quella di UMAP`], [`is ${e[0]} on the 64 columns, ${e[1]} on the t-SNE map and ${e[2]} on the UMAP one`]);
  // HDBSCAN gains from the maps too, and by how much depends on its settings: with one point as its least sample the columns do much better.
  const gain = (least: "1" | "None") => Math.min(mid(settings.tsne[least]), mid(settings.umap[least])) - mid(settings.columns[least]);
  assert.ok(gain("1") > 0.1 && gain("None") > 2 * gain("1"));
});
