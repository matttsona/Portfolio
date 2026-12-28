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
// The Python program of "In pratica", and its times (counts-k-means-tanti-dati-pratica.py).
import million from "./counts-k-means-tanti-dati-pratica.json" with { type: "json" };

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
  assert.equal(ROUND / (100 * QUARTERS), 200);
  // The four depots at the bottom right, on two quarters; one depot for two quarters.
  const { centres } = walk.at(-1)!, { middles } = cityOf(TOWN), corner = ([x, y]: Point) => x > 7 && x < 8.5 && y < 1.6;
  assert.deepEqual([centres.filter(corner).length, middles.filter(corner).length], [4, 2]);
  const left = ([x, y]: Point) => x > 3.5 && x < 5.5 && y > 2.5 && y < 4.5;
  assert.deepEqual([centres.filter(left).length, middles.filter(left).length], [1, 2]);
  assert.ok(centres.every((_, g) => points.filter((p) => nearest(p, centres) === g).length >= 100));
  const ten = judge(points, upTo(miniBatches(points, start, 3), 10 * DELIVERIES)!.centres).total;
  // Larger handfuls leave the four where they are too.
  for (const size of [256, 1024, 4096]) assert.equal(upTo(miniBatches(points, start, 3, size), 10 * DELIVERIES)!.centres.filter(corner).length, 4);
  // K-means goes on from there, and stops lower: one depot goes to the quarters that had one for two; the four stay.
  const end = upTo(kMeans(points, centres))!.centres, far = end.map((c, g) => Math.hypot(c[0] - centres[g][0], c[1] - centres[g][1]));
  assert.deepEqual([end.filter(corner).length, end.filter(left).length, far.filter((km) => km > 1).length], [4, 2, 1]);
  said([`scenderebbe ancora, fino a ${it(judge(points, end).total)}`], [`would go down further, to ${en(judge(points, end).total)}`]);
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
  // A palette as low as the lowest we know, from a draw of e-means: its least useful colour is worth more than one for the sun.
  const best = upTo(kMeans(pixels, upTo(eMeansFor(pixels, randomStart(pixels, COLOURS, 7), 7, 3))!.centres))!.centres;
  near(judge(pixels, best).total / LOWEST, 1, 0.001);
  const least = Math.min(...best.map((_, g) => costOf(g, best, pixels))), forSun = judge(pixels, best).total - judge(pixels, [...best, SUN]).total;
  assert.deepEqual([Math.round(least / 10_000), Math.round(forSun / 5000)], [16, 11]);
  said(["circa 160 mila", "circa 55 mila"], ["about 160 thousand", "about 55 thousand"]);
});

/** The middle of the draws, in the first set; and in all three. */
const mid = (rows: Record<string, number[]>[], name: string) => rows[0][name][1], mids = (rows: Record<string, number[]>[], name: string) => rows.map((set) => set[name][1]);
/** As the tables round it. */
const cent = (value: number, format: typeof it) => (value < 0.05 ? "0%" : `${format(value, value < 0.5 ? 1 : 0)}%`);

test("the counts are of this code: some of their draws, again", () => {
  const { points } = city(1), start = randomStart(points, QUARTERS, 1), row = (passes: number) => judge(points, upTo(eMeansFor(points, start, 1, passes))!.centres).total;
  // (The spreads of the city hold the first draw between them: its own numbers are in the second program.)
  assert.ok(row(1) < judge(points, upTo(kMeans(points, start))!.centres).total);
  assert.deepEqual([counts.draws, counts.sets], [200, [1, 201, 401]]);
  near(counts.best, LOWEST, 0.01);
  assert.deepEqual(recipe(DELIVERIES, QUARTERS, 3).size, 128);
});

test("the race on two hundred cities", () => {
  const { wins } = counts, rows: Record<string, number[]>[] = counts.city, cell = (name: string, format: typeof it) => cent(mid(rows, name), format);
  for (const [text, format, late, end] of [[TEXT.it, it, "non è partito", "Alla fine"], [TEXT.en, en, "not started", "At the end"]] as const) {
    const lines = [
      `| ${format(0.1, 1)} | ${late} | ${cell("batch some 0.1", format)} | ${cell("e 0.1", format)} |`,
      ...[1, 3].map((passes) => `| ${passes} | ${cell(`k-means plus ${passes}`, format)} | ${cell(`batch some ${passes}`, format)} | ${cell(`e ${passes}`, format)} |`),
      `| ${end} | ${cell("k-means plus end", format)} | ${cell("batch some 10", format)} | ${cell("e 10", format)} |`,
    ];
    assert.ok(text.includes(lines.join(" ")), lines.join("\n"));
  }
  said([`la mediana è ${it(mid(rows, "read k-means plus"))} letture`, `il ${it(mid(rows, "k-means plus end"))}% di k-means diventa il ${it(mid(rows, "k-means better end"))}%`, `k-means arriva al ${it(mid(rows, "k-means five"))}%, ma dopo ${it(mid(rows, "read k-means five"))} letture`],
    [`the median is ${en(mid(rows, "read k-means plus"))} readings`, `the ${en(mid(rows, "k-means plus end"))}% of k-means into ${en(mid(rows, "k-means better end"))}%`, `k-means gets to ${en(mid(rows, "k-means five"))}%, but after ${en(mid(rows, "read k-means five"))} readings`]);
  // K-means at its end and the mini-batch swap places with other cities; e-means is always ahead.
  const [a, b] = [mids(rows, "k-means plus end"), mids(rows, "batch some 10")];
  assert.deepEqual(a.map((value, s) => value < b[s]), [false, true, true]);
  assert.deepEqual([0, 2].map((q) => Math.round(rows[0]["k-means plus end"][q])), [5, 40]);
  assert.ok(wins.city["batch some 10 < k-means plus end"].every((n) => n > 80 && n < 120));
  for (const passes of [0.1, 1, 3, 10]) assert.ok(mids(rows, `e ${passes}`).every((value, s) => value < rows[s][`batch some ${passes}`][1] && value < a[s]));
  // Mini-batch k-means from the start of scikit-learn: k-means++ on more points, with more tries.
  const more = counts.more.city, rich = Math.round(more[0]["batch rich 10"][1]);
  assert.ok(more.every((set) => Math.abs(set["batch rich 10"][1] - rich) < 1.5 && set["batch rich 10"][1] < 12));
  said([`il nostro finisce al ${rich}%`], [`ours ends at ${rich}%`]);
  // In the demo e-means is planned for three passes: looked at before its end, it is higher up than in the table.
  for (const passes of [0.1, 1]) assert.ok(more.every((set, s) => set[`planned ${passes}` as "planned 1"][1] > rows[s][`e ${passes}`][1]));
  // Handfuls of 64 are among the best sizes tried.
  for (const size of [16, 256, 1024]) assert.ok(mid(rows, "batch some 1") < mid(rows, `batch of ${size} 1`) + 0.1);
  said([`era all'${it(mid(rows, "stopped 1"), 1)}% invece che allo ${it(mid(rows, "e 1"), 1)}%`], [`it was at ${en(mid(rows, "stopped 1"), 1)}% instead of ${en(mid(rows, "e 1"), 1)}%`]);
});

test("two hundred draws on the painting", () => {
  const { painting: rows, wins } = counts;
  assert.ok(mids(rows, "e 10").every((value) => value < 1));
  const level = wins.painting["e 3 < k-means plus end"];
  assert.ok(level.every((n) => n > 85 && n < 115));
  const cell = (name: string, format: typeof it) => format(mid(rows, name)), read = "read k-means plus", five = wins.painting["k-means five < e 3"];
  said([`la mediana è l'${cell("k-means plus end", it)}% sopra il totale più basso, dopo ${cell(read, it)} letture`, `in ${level[0]} sorteggi su 200`, `Il mini-batch si ferma al ${cell("batch some 10", it)}%`],
    [`the median is ${cell("k-means plus end", en)}% above the lowest total, after ${cell(read, en)} readings`, `in ${level[0]} draws out of 200`, `The mini-batch stops at ${cell("batch some 10", en)}%`]);
  assert.ok(five.every((n) => n > 170) && wins.painting["k-means five < e 10"].every((n) => n > 130));
  const work = mid(rows, "read k-means five");
  said([`in ${five[0]} sorteggi su 200. Le letture sono ${it(work)}`], [`in ${five[0]} draws out of 200. The readings are ${en(work)}`]);
  said([`la mediana è il ${cell("sample 1600", it)}% sopra il più basso, dopo ${it(mid(rows, "read sample 1600"), 1)} letture`], [`the median is ${cell("sample 1600", en)}% above the lowest, after ${en(mid(rows, "read sample 1600"), 1)} readings`]);
  // The final touch, with one reading: better without.
  assert.ok(wins.painting["only open 1 < e 1"].every((n) => n > 150));
});

test("what each part does, the order of the file and the villages", () => {
  const { city: town, painting: colours, order, villages } = counts;
  const parts = [["only neither 3", "Nessuno dei due", "Neither"], ["only fade 3", "Solo dimenticare", "Only forgetting"], ["only revive 3", "Solo spostare", "Only moving"], ["e 3", "Tutti e due", "Both"]];
  for (const [name, inItalian, inEnglish] of parts) {
    const row = `${it(mid(town, name))}% | ${it(mid(colours, name))}% |`;
    said([`| ${inItalian} | ${row}`], [`| ${inEnglish} | ${row}`]);
  }
  // Which part counts more is the same in every set of draws.
  for (const s of [0, 1, 2]) assert.ok(town[s]["only revive 3"][1] < town[s]["only fade 3"][1] && colours[s]["only fade 3"][1] < colours[s]["only revive 3"][1]);
  // With the quarters nearly touching, forgetting counts more: the cause of the difference is the empty land between them.
  const [touching] = counts.near;
  assert.ok(counts.near.every((set) => set.fade[1] < set.revive[1] / 2 && set.revive[1] < set.neither[1]));
  said([`il solo dimenticare arriva all'${it(touching.fade[1])}%, il solo spostare al ${it(touching.revive[1])}%`], [`only forgetting gets to ${en(touching.fade[1])}%, only moving to ${en(touching.revive[1])}%`]);
  const file = (name: string) => Math.round(order.city[0][name as "e file 1"][1]);
  assert.deepEqual([file("e file 1"), Number(order.city[0]["e mixed 1"][1].toFixed(1))], [1200, 0.1]);
  // (Moving alone does as much damage as the two together, forgetting alone much less.)
  assert.deepEqual([file("only revive file 1"), file("only fade file 1")], [1226, 150]);
  said(["a circa il 1200%", `dal ${file("batch mixed 1")}% al ${file("batch file 1")}%`], ["to about 1,200%", `from ${file("batch mixed 1")}% to ${file("batch file 1")}%`]);
  const far = villages[20][0];
  for (const [name, inItalian, inEnglish] of [["k-means plus", "K-means, da k-means++", "K-means, from k-means++"], ["batch some 1", "Mini-batch, 1 lettura", "Mini-batch, 1 reading"], ["batch some 10", "Mini-batch, 10 letture", "Mini-batch, 10 readings"], ["e 3", "E-means, 3 letture", "E-means, 3 readings"]] as const)
    said([`| ${inItalian} | ${far[name]} su 600 |`], [`| ${inEnglish} | ${far[name]} of 600 |`]);
  said([`ne sono serviti ${far["e size 3"]} su 600. Senza spostare nessuno sono ${far["e still 3"]}`, `con 690 consegne, i villaggi serviti sono ${far.sample} su 600`], [`after 3 readings ${far["e size 3"]} out of 600 are served. Moving nobody, they are ${far["e still 3"]}`, `with 690 deliveries, the villages served are ${far.sample} out of 600`]);
  // A sample without any of the twenty.
  near(Array.from({ length: 20 }, (_, i) => (20_060 - 690 - i) / (20_060 - i)).reduce((a, b) => a * b, 1), 0.5, 0.01);
  assert.equal(city(1, 20).points.length, 20_060);
  near((690 * 20) / 20_060, 0.69, 0.005);
});

test("the order of the demo, and the row by row of the file", () => {
  const { quarters, points } = cityOf(TOWN), rows = sorted({ points, quarters, middles: [] });
  assert.equal(new Set(rows).size, DELIVERIES);
  const last = (order: string, who: string) => [...inOrder(order, who)].at(-1)!;
  assert.deepEqual([last("file", "e").read, last("mixed", "e").read], [DELIVERIES, DELIVERIES]);
  assert.ok(last("file", "e").total > 5 * last("mixed", "e").total && last("file", "batch").total > 2 * last("mixed", "batch").total);
});

test("the exercise with the fixed step: the centres go on hopping", () => {
  const { points } = cityOf(TOWN), jump = (fixed: boolean) => {
    const centres = randomStart(points, QUARTERS, 3), seen = centres.map(() => 0), random = draws(9);
    let most = 0;
    for (let t = 0; t < 3000; t++) {
      const old = centres.map((c) => [...c]), handful = Array.from({ length: 64 }, () => points[Math.floor(random() * points.length)]), groups = handful.map((p) => nearest(p, centres));
      handful.forEach((p, i) => move(centres[groups[i]], p, fixed ? 1 / 64 : 1 / ++seen[groups[i]]));
      if (t >= 2900) most = Math.max(most, ...centres.map((c, g) => Math.hypot(c[0] - old[g][0], c[1] - old[g][1])));
    }
    return most;
  };
  assert.ok(jump(true) > 20 * jump(false));
});

test("a million deliveries: what the program prints, ten draws, and the times", () => {
  const { first, above, seconds, rounds } = million, alone = million["one processor"], names = ["k_means", "mini_batch", "e_means", "on_a_sample"] as const;
  for (const text of ["it", "en"]) {
    const raw = readFileSync(resolve(folder, `${text}.mdx`), "utf-8");
    // (The seconds change at every run: the printed ones are of one of them.)
    for (const name of names) assert.match(raw, new RegExp(`^# ${name} ${first[name].total} [\\d.]+ s$`, "m"));
  }
  said([`la mediana è il ${it(above.k_means, 1)}% sopra il più basso per k-means, il ${it(above.mini_batch, 1)}% per il mini-batch, lo ${it(above.e_means, 1)}% per e-means. Per k-means sul campione è il ${it(above.on_a_sample, 1)}%`, `k-means qui ha fatto ${rounds[0]} giri`],
    [`the median is ${en(above.k_means, 1)}% above the lowest for k-means, ${en(above.mini_batch, 1)}% for the mini-batch, ${en(above.e_means, 1)}% for e-means. For k-means on the sample it is ${en(above.on_a_sample, 1)}%`, `k-means here did ${rounds[0]} rounds`]);
  assert.ok(seconds.on_a_sample < 0.15 && seconds.on_a_sample > 0.05 && Math.round(seconds.k_means) === 1);
  said([`la mediana è ${it(above.on_a_sample, 1)}% contro ${it(above.k_means, 1)}%`], [`the median is ${en(above.on_a_sample, 1)}% against ${en(above.k_means, 1)}%`]);
  const times = seconds.k_means / seconds.mini_batch, one = alone.k_means / alone.mini_batch;
  assert.ok(times > 2.5 && times < 4.5, String(times));
  assert.ok(one > 8 && one < 12, String(one));
  assert.ok(million.fit > 10 * seconds.k_means && million.with.processors === 16);
  said([`ci metteva circa ${it(Math.floor(million.fit))} secondi`, "circa dieci volte tanto"], [`took about ${en(Math.floor(million.fit))} seconds`, "about ten times as long"]);
});
