// tests/unit/lesson-kmeans.test.ts
// The lesson "Trovare i gruppi": k-means against every possible division of the twelve penguins, its totals against a
// plainer sum, and the numbers in the two texts against the code.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { test } from "node:test";
import { bill, centreOf, flipper, kMeans, nearest, pointsOf, settle, squared, START, total, twelve, type Point } from "../../src/contents/learn/lessons/k-means/model.ts";
import { ALL, BILL, FLIPPER, fromScale, PICKED, SCALED, SPECIES, toScale, UNITS } from "../../src/contents/learn/lessons/k-means/penguins.ts";
import { agreement, ISLANDS, SHAPES } from "../../src/contents/learn/lessons/k-means/shapes.ts";
import { atRandom, bestOf, draws, runFrom, scattered, silhouette } from "../../src/contents/learn/lessons/k-means/starts.ts";
import { borders, rounds, walk } from "../../src/contents/learn/lessons/k-means/walk.ts";

const folder = resolve(import.meta.dirname, "../../src/contents/learn/lessons/k-means");
const near = (value: number, expected: number, within = 1e-9) => assert.ok(Math.abs(value - expected) < within, `${value} is not ${expected}`);
const add = (values: number[]) => values.reduce((sum, v) => sum + v, 0);
const mean = (values: number[]) => add(values) / values.length;
/** The total of a division another way: for each group, the squares minus the square of the sum over how many. */
function plain(points: Point[], groups: number[]): number {
  return add([...new Set(groups)].flatMap((g) => (["x", "y"] as const).map((key) => {
    const own = points.filter((_, i) => groups[i] === g).map((p) => p[key]);
    return add(own.map((v) => v * v)) - add(own) ** 2 / own.length;
  })));
}
/** The lowest total of all the divisions in k groups. */
function lowest(points: Point[], k: number): number {
  let best = Infinity;
  const groups = points.map(() => 0);
  const place = (i: number) => {
    if (i === points.length) return void (best = Math.min(best, plain(points, groups)));
    for (let g = 0; g < k; g++) (groups[i] = g), place(i + 1);
  };
  place(1);
  return best;
}
const table = (groups: number[]) => [0, 1, 2].map((g) => ["A", "C", "G"].map((kind) => groups.filter((other, i) => other === g && SPECIES[i] === kind).length));

test("the twelve are real penguins, rounded", () => {
  assert.deepEqual([flipper, bill], [PICKED.map((i) => ALL[i].x), PICKED.map((i) => Math.round(ALL[i].y))]);
  assert.equal(ALL.length, 342);
  assert.equal(SPECIES.length, 342);
});

test("two groups and three: the best there is, by trying them all", () => {
  const two = settle(twelve, START), three = settle(twelve, [...START, { x: 187, y: 36 }]);
  near(two.total, lowest(twelve, 2)); near(two.total, 426);
  near(three.total, lowest(twelve, 3)); near(three.total, 145.41666666666666);
  assert.deepEqual(two.centres, [{ x: 190, y: 37 }, { x: 222, y: 50 }]);
  near(total(twelve, two.groups, two.centres), plain(twelve, two.groups));
  let good = 0, all = 0;
  for (let a = 0; a < 12; a++) for (let b = a + 1; b < 12; b++) for (let c = b + 1; c < 12; c++) all++, (good += Number(settle(twelve, [a, b, c].map((i) => twelve[i])).total < 145.5));
  assert.deepEqual([good, all], [140, 220]);
});

test("the total never goes up, and the end is a rest", () => {
  const cases: [Point[], Point[]][] = [[twelve, START], ...[1, 2, 3, 4].map((seed): [Point[], Point[]] => [SCALED, atRandom(SCALED, 4, draws(seed))]), [ISLANDS.points, atRandom(ISLANDS.points, 9, draws(6))]];
  for (const [points, start] of cases) {
    const steps = [...rounds(points, start)].slice(1), last = steps.at(-1)!;
    steps.forEach((step, i) => i && assert.ok(step.total <= steps[i - 1].total + 1e-9));
    assert.equal(last.kind, "end");
    near(last.total, plain(points, last.groups), 1e-6);
    points.forEach((p, i) => assert.ok(last.centres.every((c) => squared(p, last.centres[last.groups[i]]) <= squared(p, c) + 1e-12)));
  }
});

test("the steps shown are the steps of the code", () => {
  const steps = [...walk(twelve, START)], halves = [...kMeans(twelve, START)].map(({ groups, centres }) => total(twelve, groups, centres));
  // (The generator hands over the same lists each time: read as they come.)
  const read: number[] = [];
  for (const { groups, centres } of kMeans(twelve, START)) read.push(total(twelve, groups, centres));
  assert.equal(halves.length, read.length);
  const shown = steps.filter(({ kind, i }) => kind === "assign" || kind === "end" || (kind === "point" && i === 11) || (kind === "centre" && i === 1)).map((step) => step.total);
  [8875, 2700.5, 1846.35, 1266, 786, 426, 426].forEach((v, i) => (near(shown[i], v, 1e-6), near(read[i], v, 1e-6)));
  assert.equal(shown.length, 7);
  assert.equal(steps.at(-1)!.round, 4);
  assert.equal([...walk(twelve, [twelve[2], twelve[9]])].at(-1)!.round, 2);
  near([...walk(twelve, [twelve[2], twelve[9]])].at(-1)!.total, 426);
  const [one, two] = steps.filter(({ kind }) => kind === "centre");
  near(one.centres[0].x, 204.6); near(two.centres[1].x, 229);
  assert.deepEqual([0, 1].map((g) => two.groups.filter((other) => other === g).length), [10, 2]);
  assert.equal(steps.find(({ kind }) => kind === "assign")!.changed.length, 3);
});

test("a centre with no points stays where it is", () => {
  const { groups, centres } = settle(twelve, pointsOf([205, 200], [46, 60]));
  assert.ok(groups.every((g) => g === 0));
  assert.deepEqual(centres[1], { x: 200, y: 60 });
});

test("the borders are where two centres are equally far and no other nearer", () => {
  const { centres } = bestOf(SCALED, 5, 5), pieces = borders(centres, { min: { x: -3, y: -3 }, max: { x: 3, y: 3 } });
  assert.ok(pieces.length >= 4);
  for (const [a, b] of pieces) {
    const at = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }, gaps = centres.map((c) => squared(at, c)).sort((p, q) => p - q);
    near(gaps[0], gaps[1], 1e-9);
  }
});

test("the common scale", () => {
  for (const key of ["x", "y"] as const) {
    near(mean(SCALED.map((p) => p[key])), 0); near(mean(SCALED.map((p) => p[key] ** 2)), 1);
  }
  near(fromScale(toScale({ x: 200, y: 40 })).y, 40);
});

test("the silhouette, against the definition", () => {
  const far = (p: Point, q: Point) => Math.hypot(p.x - q.x, p.y - q.y), { groups } = settle(twelve, START);
  const scores = twelve.map((p, i) => {
    const own = twelve.filter((_, j) => j !== i && groups[j] === groups[i]).map((q) => far(p, q)), other = twelve.filter((_, j) => groups[j] !== groups[i]).map((q) => far(p, q));
    return (mean(other) - mean(own)) / Math.max(mean(other), mean(own));
  });
  near(silhouette(twelve, { groups }), mean(scores));
});

// ---- The numbers in the texts ----

const textOf = (locale: "it" | "en") => readFileSync(resolve(folder, `${locale}.mdx`), "utf-8").replace(/\r\n/g, "\n").replaceAll("\u00a0", " ").replaceAll("’", "'");
/** Phrases in both texts, {n} for the numbers: with a comma in Italian. */
function said(it: string, en: string, ...values: [value: number, digits: number][]) {
  for (const [locale, phrase] of [["it", it], ["en", en]] as const) {
    let i = 0;
    const whole = phrase.replace(/\{n\}/g, () => {
      const [value, digits] = values[i++], written = String(Number(value.toFixed(digits))).replace("-", "−");
      return locale === "it" ? written.replace(".", ",") : written;
    });
    assert.equal(i, values.length);
    assert.ok(textOf(locale).includes(whole), `${locale}.mdx does not say "${whole}"`);
  }
}
const whole = (...values: number[]): [number, number][] => values.map((v) => [v, 6]);

test("the texts: the twelve and the rounds", () => {
  twelve.forEach((p, i) => said(`| ${i + 1} | {n} | {n} |`, `| ${i + 1} | {n} | {n} |`, ...whole(p.x, p.y)));
  const [a, , b, , c, , d] = [...rounds(twelve, START)].slice(1).map((step) => step.total), moved = [...rounds(twelve, START)].filter(({ kind }) => kind === "move").map((step) => step.total);
  [a, b, c].forEach((v, i) => said(`| ${i + 1} | {n} | {n} |`, `| ${i + 1} | {n} | {n} |`, ...whole(v, moved[i])));
  said("| 4 | {n} | nessuno", "| 4 | {n} | nobody", ...whole(d));
  const end = settle(twelve, START), squares = twelve.map((p, i) => squared(p, end.centres[end.groups[i]]));
  said(`${squares.map(() => "{n}").join(" + ")} = {n}`, `${squares.map(() => "{n}").join(" + ")} = {n}`, ...whole(...squares, add(squares)));
  near(squared({ x: 195, y: 36 }, { x: 190, y: 37 }), 26); near(squared({ x: 193, y: 35 }, { x: 197, y: 40 }), 41);
  assert.equal(end.centres[nearest({ x: 200, y: 40 }, end.centres)].x, 190);
  // The mean costs least: 68, and 5 × 2 × 2 more two millimetres away.
  const short = flipper.slice(0, 5), around = (at: number) => add(short.map((v) => (v - at) ** 2));
  said("= {n}.\n\nSposta il centro a 192: 25 + 4 + 9 + 49 + 1 = {n}", "= {n}.\n\nMove the centre to 192: 25 + 4 + 9 + 49 + 1 = {n}", ...whole(around(190), around(192)));
  near(around(192) - around(190), 5 * 4);
});

test("the texts: the scale and the species", () => {
  said("ha media {n} mm e deviazione standard {n}.\n- Il becco ha media {n} mm e deviazione standard {n}", "has mean {n} mm and standard deviation {n}.\n- The bill has mean {n} mm and standard deviation {n}", [FLIPPER.mean, 2], [FLIPPER.deviation, 2], [BILL.mean, 2], [BILL.deviation, 2]);
  near(toScale({ x: 215, y: 40 }).x, 1, 0.01);
  const [mm, cm, scale] = (["mm", "cm", "scale"] as const).map((unit) => bestOf(ALL.map(UNITS[unit].to), 3, 100));
  assert.equal(342 - agreement(cm.groups, mm.groups), 28);
  near(cm.total, 8632.93, 0.01);
  const right = (groups: number[]) => add(table(groups).map((row) => Math.max(...row)));
  said("ci stanno {n} pinguini su 342. In millimetri, senza scala comune, sarebbero stati {n}", "these hold {n} penguins out of 342. In millimetres, without a common scale, it would have been {n}", ...whole(right(scale.groups), right(mm.groups)));
  const rows = table(scale.groups).sort((a, b) => b[0] - a[0]);
  for (const [g, it, en] of [[0, "Adelia", "Adélies"], [1, "antartici", "chinstraps"], [2, "papua", "Gentoos"]] as const) said(`| {n} ${it} | {n} |`, `| {n} ${en} | {n} |`, ...whole(rows[g][g], add(rows[g]) - rows[g][g]));
  for (let seed = 1; seed <= 20; seed++) near(runFrom(SCALED, 3, seed, "random").total, scale.total, 1e-6);
  said("con totale {n}", "with total {n}", [scale.total, 2]);
});

test("the texts: the starts", () => {
  const stuck = settle(twelve, twelve.slice(0, 3));
  said("il totale si ferma a {n}", "the total stops at {n}", [stuck.total, 2]);
  assert.deepEqual(stuck.groups.slice(5), [2, 2, 2, 2, 2, 2, 2]);
  const best = bestOf(ISLANDS.points, 9, 50).total, hits = (points: Point[], k: number, top: number, method: "random" | "plus") => Array.from({ length: 1000 }, (_, i) => runFrom(points, k, i + 1, method).total <= top).filter(Boolean).length;
  said("Il totale più basso è {n}", "The lowest total is {n}", [best, 2]);
  let five = 0;
  for (let q = 0; q < 1000; q++) five += Number([1, 2, 3, 4, 5].some((i) => runFrom(ISLANDS.points, 9, q * 5 + i).total < best + 0.01));
  said("{n} volte su 1000. Con k-means++, {n}. Con k-means++ ripetuto cinque volte, tenendo il migliore, {n}", "{n} times out of 1000. With k-means++, {n}. With k-means++ repeated five times, keeping the best, {n}", ...whole(hits(ISLANDS.points, 9, best + 0.01, "random"), hits(ISLANDS.points, 9, best + 0.01, "plus"), five));
  const four = bestOf(SCALED, 4, 300).total * 1.01;
  said("{n} volte su 1000 partendo a caso, e {n} con", "{n} times out of 1000 starting at random, and {n} with", ...whole(hits(SCALED, 4, four, "random"), hits(SCALED, 4, four, "plus")));
});

test("the texts: the shapes, the outlier and how many groups", () => {
  for (const { points, made } of Object.values(SHAPES)) {
    const best = bestOf(points, 2, 20), means = [0, 1].map((g) => centreOf(points, made, g, points[0]));
    assert.ok(best.total < total(points, made, means));
    assert.ok(agreement(best.groups, made) < made.length * 0.75);
  }
  // The eighth penguin: with its group up to 279 mm, alone from 280.
  const alone = (x: number) => {
    const points = twelve.map((p, i) => (i === 7 ? { x, y: p.y } : p)), own = plain(points, points.map((_, i) => Number(i > 4))), apart = plain(points, points.map((_, i) => Number(i === 7)));
    near(Math.min(own, apart), lowest(points, 2), 1e-6);
    return apart < own;
  };
  assert.deepEqual([279, 280, 320].map(alone), [false, true, true]);
  const nowhere = scattered(342, 1), tops = [SCALED, nowhere].map((points) => bestOf(points, 1, 1).total);
  for (let k = 2; k <= 5; k++) {
    [SCALED, nowhere].forEach((points, i) => {
      const best = bestOf(points, k, 20);
      said(`| ${k} | {n}% | {n} |`, `| ${k} | {n}% | {n} |`, [(best.total / tops[i]) * 100, 1], [silhouette(points, best), 3]);
    });
  }
  const two = table(bestOf(SCALED, 2, 20).groups).slice(0, 2).sort((a, b) => b[0] - a[0]);
  said("{n} pinguini antartici finiscono con gli Adelia e {n} con i papua", "{n} chinstrap penguins end up with the Adélies and {n} with the Gentoos", ...whole(two[0][1], two[1][1]));
});

test("the texts: costs and limits", () => {
  const rounds = Array.from({ length: 20 }, (_, i) => runFrom(SCALED, 3, i + 1, "random").rounds);
  said(
    "sono {n} × 3 × 2 = {n} quadrati a giro, e nei venti sorteggi i giri andavano da {n} a {n}", "that is {n} × 3 × 2 = {n} squares a round, and in the twenty draws there were from {n} to {n} rounds",
    ...whole(SCALED.length, SCALED.length * 6, Math.min(...rounds), Math.max(...rounds)),
  );
  const nowhere = scattered(342, 1), scores = [2, 3, 4, 5].map((k) => silhouette(nowhere, bestOf(nowhere, k, 20)));
  said("la silhouette ne sceglieva {n}", "the silhouette chose {n}", ...whole(scores.indexOf(Math.max(...scores)) + 2));
  const lowest = bestOf(ISLANDS.points, 9, 50).total, lucky = Array.from({ length: 1000 }, (_, i) => runFrom(ISLANDS.points, 9, i + 1, "random").total).filter((total) => total < lowest + 0.01).length;
  said("arrivava al totale migliore {n} volte su 1000", "it reached the best total {n} times out of 1000", ...whole(lucky));
  const [mm, cm] = (["mm", "cm"] as const).map((unit) => bestOf(ALL.map(UNITS[unit].to), 3, 100).groups);
  said("in centimetri {n} pinguini cambiavano gruppo", "in centimetres {n} penguins changed group", ...whole(ALL.length - agreement(cm, mm)));
});
