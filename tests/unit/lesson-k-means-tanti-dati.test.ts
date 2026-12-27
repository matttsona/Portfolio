// The lesson "K-means su tanti dati": its calculations, and the numbers in its two texts against the code.
// The totals of every draw were also worked out by a second program, in NumPy, written from the papers.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { test } from "node:test";
import { eMeans, miniBatch, move, nearest, type Point } from "../../src/contents/learn/lessons/k-means-tanti-dati/model.ts";
import { eMeansFor, HANDFUL, miniBatches, randomStart, upTo } from "../../src/contents/learn/lessons/k-means-tanti-dati/rivals.ts";
import { draws, judge, kMeans, plusPlus, recipe, sampleOf, shuffled } from "../../src/contents/learn/lessons/k-means-tanti-dati/runs.ts";
import { city, COLOURS, DELIVERIES, LOWEST, pixelsOf, QUARTERS, sorted, SUN } from "../../src/contents/learn/lessons/k-means-tanti-dati/samples.ts";
import { byHandfuls, cityOf, costOf, depotAfter, inOrder, LOOKS, meanOf, moved, movedBy, painting, ROAD, ROUND, STUCK, TOWN } from "../../src/contents/learn/lessons/k-means-tanti-dati/scenes.ts";
// The counts that take too long for a test, made by the script beside them (counts-k-means-tanti-dati.ts).
import counts from "./counts-k-means-tanti-dati.json" with { type: "json" };

const folder = resolve(import.meta.dirname, "../../src/contents/learn/lessons/k-means-tanti-dati");
const pixels = pixelsOf(JSON.parse(readFileSync(resolve(folder, "data/painting.json"), "utf-8")).pixels);
/** A lesson's text as the reader finds it: the marks out, the signs plain. */
const textOf = (locale: string) => readFileSync(resolve(folder, `${locale}.mdx`), "utf-8").replace(/<\/?(Term|Concept|En)[^>]*>/g, "").replace(/\s+/g, " ").replaceAll("’", "'").replaceAll("−", "-");
const TEXT = { it: textOf("it"), en: textOf("en") };
function said(it: string[], en: string[]): void {
  for (const [locale, phrases] of [["it", it], ["en", en]] as const) for (const phrase of phrases) assert.ok(TEXT[locale].includes(phrase), `${locale}.mdx does not say "${phrase}"`);
}
const it = (n: number, digits = 0) => new Intl.NumberFormat("it", { minimumFractionDigits: digits, maximumFractionDigits: digits, useGrouping: "min2" }).format(n);
const en = (n: number, digits = 0) => new Intl.NumberFormat("en", { minimumFractionDigits: digits, maximumFractionDigits: digits }).format(n);
const near = (value: number, expected: number, tolerance = 1e-9) => assert.ok(Math.abs(value - expected) <= tolerance, `${value} is not ${expected}`);

test("by hand: one n-th of the way keeps the mean", () => {
  assert.deepEqual(ROAD.map((_, i) => depotAfter(i + 1)), [4, 6, 5, 6, 5]);
  ROAD.forEach((_, i) => near(depotAfter(i + 1), meanOf(ROAD.slice(0, i + 1))));
  // Only the right share gets there, for every delivery.
  for (const seen of [2, 3, 4, 5]) assert.deepEqual([1, 2, 3, 4, 5].filter((share) => Math.abs(movedBy(seen, share) - depotAfter(seen)) < 1e-9), [seen]);
  const depot = [20];
  move(depot, [70], 1 / 100);
  near(depot[0], 20.5);
  said(["al km 4, 8, 3, 9 e 1", "24 / 4 = 6"], ["at km 4, 8, 3, 9 and 1", "24 / 4 = 6"]);
});

test("mini-batch k-means: each centre is the plain mean of what it has received, and with the step 1/t the fade is the same", () => {
  const random = draws(5), points = Array.from({ length: 120 }, () => [random(), random()]), start = points.slice(0, 4).map((p) => [...p]);
  const a = start.map((c) => [...c]), b = start.map((c) => [...c]), seen = [0, 0, 0, 0], weight = [0, 0, 0, 0], got: Point[][] = [[], [], [], []];
  for (let t = 0; t < 12; t++) {
    const handful = points.slice(10 * t, 10 * t + 10);
    for (const p of handful) got[nearest(p, a)].push(p);
    miniBatch(handful, a, seen);
    eMeans(handful, b, weight, 1 / (t + 1));
  }
  a.forEach((c, g) => c.forEach((value, j) => {
    if (got[g].length) near(value, meanOf(got[g].map((p) => p[j])));
    near(value, b[g][j]);
  }));
  assert.deepEqual(seen, got.map((all) => all.length));
});

test("the draws: a shuffle keeps everything, a sample repeats nothing, k-means never goes up", () => {
  assert.deepEqual(shuffled(50, draws(3)).sort((a, b) => a - b), Array.from({ length: 50 }, (_, i) => i));
  const points = city(9).points.slice(0, 3000), few = sampleOf(points, 500, draws(4));
  assert.equal(new Set(few).size, 500);
  let last = Infinity;
  for (const { centres } of kMeans(points, plusPlus(points, 6, draws(2)))) {
    const { total, sizes } = judge(points, centres);
    assert.ok(total <= last + 1e-6);
    assert.equal(sizes.reduce((a, b) => a + b), 3000);
    last = total;
  }
});

test("a handful at a time: the city of the demo", () => {
  const { points } = cityOf(TOWN), walk = [...byHandfuls(3)], totals = walk.map(({ total }) => total);
  assert.deepEqual([points.length, ROUND, HANDFUL, LOOKS.at(-1)], [DELIVERIES, 400_000, 64, Math.ceil(DELIVERIES / 64)]);
  assert.equal(walk.at(-1)!.read, DELIVERIES);
  const start = randomStart(points, QUARTERS, 3), round = judge(points, upTo(kMeans(points, start), DELIVERIES)!.centres).total;
  said([`il totale parte da ${it(totals[0])}. Dopo una manciata è già ${it(totals[1])}, dopo cinque ${it(totals[5])}`, `è a ${it(round)}`], [`the total starts from ${en(totals[0])}. After one handful it is already ${en(totals[1])}, after five ${en(totals[5])}`, `is at ${en(round)} after a whole round`]);
  assert.equal(10 * HANDFUL * QUARTERS, 12_800);
  assert.ok(ROUND / 12_800 > 30);
  // The four depots at the bottom right, on two quarters; one depot for two quarters.
  const { centres } = walk.at(-1)!, { middles } = cityOf(TOWN), corner = ([x, y]: Point) => x > 7 && x < 8.5 && y < 1.6;
  assert.deepEqual([centres.filter(corner).length, middles.filter(corner).length], [4, 2]);
  const left = ([x, y]: Point) => x > 3.5 && x < 5.5 && y > 2.5 && y < 4.5;
  assert.deepEqual([centres.filter(left).length, middles.filter(left).length], [1, 2]);
  assert.ok(centres.every((_, g) => points.filter((p) => nearest(p, centres) === g).length >= 100));
  const ten = judge(points, upTo(miniBatches(points, start, 3), 10 * DELIVERIES)!.centres).total;
  said([`dopo dieci letture il totale è ${it(ten)}, da ${it(totals.at(-1)!)}`], [`after ten readings the total is ${en(ten)}, from ${en(totals.at(-1)!)}`]);
});

test("the memory: half after ten handfuls", () => {
  const left = (step: number) => (1 - step / 100) ** 10, good = Array.from({ length: 31 }, (_, i) => i).filter((step) => Math.abs(100 * left(step) - 50) < 5);
  assert.deepEqual(good, [6, 7]);
  said([`circa ${it(left(7), 2)}`, `il 6% va bene: ${it(left(6), 2)}`], [`about ${en(left(7), 2)}`, `6% will do too: ${en(left(6), 2)}`]);
});

test("one depot too many: which one to take, and where to put it", () => {
  const costs = STUCK.map((_, g) => costOf(g)), low = STUCK.flatMap((_, from) => STUCK.flatMap((_, to) => (moved(from, to).total < 12 ? [[from + 1, to + 1]] : [])));
  assert.deepEqual(low, [[1, 4], [2, 4]]);
  near(costs[0], costs[1], 1e-6);
  said([`Togliere l'1 costa ${it(costs[0], 1)}`, `Togliere il 3 costerebbe ${it(costs[2], 1)}`], [`Removing 1 costs ${en(costs[0], 1)}`, `Removing 3 would cost ${en(costs[2], 1)}`]);
});

test("the painting: its data, and the sun", () => {
  assert.equal(pixels.length, 19_840);
  assert.ok(pixels.flat().every((value) => value >= 0 && value <= 255));
  const sun: Point[] = [];
  for (let y = 30; y < 46; y++) for (let x = 88; x < 106; x++) if (pixels[y * 160 + x][0] - pixels[y * 160 + x][2] > 90) sun.push(pixels[y * 160 + x]);
  assert.equal(sun.length, 20);
  const middle = [0, 1, 2].map((j) => sun.map((p) => p[j]).sort((a, b) => a - b)[10]);
  assert.ok(middle.every((value, j) => Math.abs(value - SUN[j]) <= 2), String(middle));
  const red = (who: "k-means" | "e", draw: number) => {
    const job = painting(pixels, who, 3, draw);
    let last = job.next();
    while (!last.done) last = job.next();
    const [r, , b] = last.value[nearest(SUN, last.value)];
    return { red: r - b > 110, above: 100 * (judge(pixels, last.value).total / LOWEST - 1) };
  };
  const tries = Array.from({ length: 10 }, (_, i) => red("k-means", i + 1));
  assert.deepEqual(tries.flatMap(({ red }, i) => (red ? [i + 1] : [])), [7]);
  assert.ok(tries.filter(({ above }) => above > tries[6].above).length <= 1);
  said([`del ${it(tries[6].above, 1)}% sopra il più basso`], [`${en(tries[6].above, 1)}% above the lowest`]);
  assert.equal(25_851_494 * COLOURS, 413_623_904);
  assert.equal(5773 * 4478, 25_851_494);
});
