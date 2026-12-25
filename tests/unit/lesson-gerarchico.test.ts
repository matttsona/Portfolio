// The lesson "Il clustering gerarchico": the joins against a plain count, the fast way against the shown one, and the
// numbers in its two texts. (Ward, the average and the divisions were also made with SciPy: the same.)
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { test } from "node:test";
import { climb, distances, gap, type Join } from "../../src/contents/learn/lessons/clustering-gerarchico/model.ts";
import { APART, apart, edits, FAMILIES, LANGUAGES } from "../../src/contents/learn/lessons/clustering-gerarchico/languages.ts";
import { ALL, SCALED, SPECIES, TWELVE } from "../../src/contents/learn/lessons/clustering-gerarchico/penguins.ts";
import { agreement, draws, SHAPES } from "../../src/contents/learn/lessons/clustering-gerarchico/shapes.ts";
import { brackets, climbFast, cut, leftAt, table, type Link } from "../../src/contents/learn/lessons/clustering-gerarchico/tree.ts";

const folder = resolve(import.meta.dirname, "../../src/contents/learn/lessons/clustering-gerarchico");
const textOf = (locale: "it" | "en") => readFileSync(resolve(folder, `${locale}.mdx`), "utf-8").replace(/\r\n/g, "\n").replaceAll("\u00a0", " ").replaceAll("’", "'").replace(/<\/?(En|Concept|Term)[^>]*>/g, "");
/** The Italian phrase is written with points: "0.132" is looked for as "0,132". */
function said(it: string[], en: string[]) {
  for (const [locale, phrases] of [["it", it.map((phrase) => phrase.replace(/(\d)\.(\d)/g, "$1,$2"))], ["en", en]] as const) {
    const text = textOf(locale);
    for (const phrase of phrases) assert.ok(text.includes(phrase), `${locale}.mdx does not say "${phrase}"`);
  }
}
const near = (a: number, b: number, by = 1e-9) => assert.ok(Math.abs(a - b) < by, `${a} is not ${b}`);
const heights = (joins: Join[]) => joins.map(({ height }) => height);

test("numbers on a line, by hand", () => {
  const far = distances();
  assert.deepEqual((["nearest", "farthest", "average"] as const).map((link) => gap([0, 1], [2, 3], far, link)), [4, 7, 5.5]);
  assert.deepEqual(climb(far, "average").map(({ a, b, height }) => [a, b, height]), [[[0], [1], 1], [[2], [3], 2], [[0, 1], [2, 3], 5.5], [[4], [0, 1, 2, 3], 9.75]]);
});

test("the twelve penguins, and where the tree is cut", () => {
  const joins = climb(table(TWELVE), "average"), sizes = (left: number) => Array.from({ length: left }, (_, g) => cut(joins, left).filter((own) => own === g).length);
  assert.deepEqual(heights(joins).slice(-3).map((h) => h.toFixed(2)), ["7.38", "13.09", "34.70"]);
  assert.deepEqual(joins.slice(0, 3).map(({ a, b, height }) => [a[0] + 1, b[0] + 1, height.toFixed(2)]), [[3, 5, "2.24"], [6, 7, "2.24"], [8, 12, "2.24"]]);
  assert.deepEqual(Array.from({ length: 37 }, (_, i) => i + 1).filter((h) => leftAt(joins, h) === 3), [8, 9, 10, 11, 12, 13]);
  assert.deepEqual([sizes(3), sizes(2)], [[5, 4, 3], [7, 5]]);
  for (const locale of ["it", "en"] as const) assert.deepEqual([...textOf(locale).matchAll(/\[(\d+), (\d+)\][,\]]/g)].slice(0, 12).map(([, x, y]) => [+x, +y]), TWELVE.map(({ x, y }) => [x, y]));
  // No two branches cross: each half of a bracket is in one piece.
  const { order } = brackets(joins);
  for (const { a, b } of joins) {
    const places = [...a, ...b].map((i) => order.indexOf(i));
    assert.equal(Math.max(...places) - Math.min(...places), places.length - 1);
  }
});

test("the fast way makes the joins of the shown one, and Ward's grow as the k-means total", () => {
  for (const { points } of Object.values(SHAPES)) {
    const far = table(points);
    for (const link of ["nearest", "farthest", "average"] as const) heights(climb(far, link)).forEach((h, i) => near(h, climbFast(far, link)[i].height));
    const total = (group: number[]) => {
      const x = group.reduce((s, i) => s + points[i].x, 0) / group.length, y = group.reduce((s, i) => s + points[i].y, 0) / group.length;
      return group.reduce((s, i) => s + (points[i].x - x) ** 2 + (points[i].y - y) ** 2, 0);
    };
    for (const { a, b, height } of climbFast(far, "ward").slice(-20)) near(height ** 2 / 2, total([...a, ...b]) - total(a) - total(b), 1e-6);
  }
});

test("the shapes", () => {
  const right = (shape: keyof typeof SHAPES, link: Link) => agreement(cut(climbFast(table(SHAPES[shape].points), link), 2), SHAPES[shape].made);
  assert.equal(SHAPES.bridge.points.length, 147);
  const all = (shape: keyof typeof SHAPES) => (["nearest", "farthest", "average", "ward"] as const).map((link) => right(shape, link));
  assert.deepEqual(all("strips").map((n) => n === 160), [true, false, false, false]);
  assert.deepEqual(all("ring").map((n) => n === 160), [true, false, false, false]);
  assert.deepEqual(all("bridge").slice(1), [146, 146, 146]);
  const lone = cut(climbFast(table(SHAPES.bridge.points), "nearest"), 2);
  assert.equal(lone.filter((g) => g === 1).length, 1);
});

test("the 342 penguins, in any order", () => {
  const far = table(SCALED), species = (link: Link) => {
    const groups = cut(climbFast(far, link), 3);
    return [0, 1, 2].map((g) => (["A", "C", "G"] as const).map((s) => groups.filter((own, i) => own === g && SPECIES[i] === s).length));
  };
  const major = species("ward").reduce((sum, row) => sum + Math.max(...row), 0);
  assert.deepEqual([ALL.length, major], [342, 328]);
  assert.deepEqual(species("nearest").map((row) => row.reduce((a, b) => a + b)), [340, 1, 1]);
  const divisions = (["ward", "nearest", "average", "farthest"] as const).map((link) => {
    const random = draws(1), seen = new Set<string>();
    for (let round = 0; round < 40; round++) {
      const order = SCALED.map((_, i) => i);
      for (let i = order.length - 1; i > 0; i--) {
        const j = Math.floor(random() * (i + 1));
        [order[i], order[j]] = [order[j], order[i]];
      }
      const groups = cut(climbFast(table(order.map((i) => SCALED[i])), link), 3), own: number[] = [];
      order.forEach((i, at) => (own[i] = groups[at]));
      seen.add(own.map((g) => own.indexOf(g)).join());
    }
    return seen.size;
  });
  assert.deepEqual(divisions, [1, 1, 2, 2]);
  said(["| Ward | 1 |", "| Più vicini | 1 |", "| Media | 2 |", "| Più lontani | 2 |"], ["| Ward | 1 |", "| Nearest | 1 |", "| Average | 2 |", "| Farthest | 2 |"]);
});

test("the languages", () => {
  assert.deepEqual([edits("sei", "seis"), apart("sei", "seis"), apart("nove", "nueve"), edits("due", "two"), edits("", "abc")], [1, 0.25, 0.4, 3, 3]);
  const ids = LANGUAGES.map(({ id }) => id), at = (a: string, b: string) => APART[ids.indexOf(a)][ids.indexOf(b)].toFixed(2);
  assert.deepEqual([ids.length, LANGUAGES.every(({ words }) => words.length === 10), at("fi", "hu"), at("it", "hu")], [16, true, "0.91", "0.90"]);
  const families = (joins: Join[], height: number) => {
    const groups = cut(joins, leftAt(joins, height));
    return [...new Set(groups)].map((g) => ids.filter((_, i) => groups[i] === g).sort().join()).sort();
  };
  const average = climb(APART, "average"), right = FAMILIES.map((family) => [...family].sort().join()).sort();
  const good = Array.from({ length: 96 }, (_, i) => (i + 5) / 100).filter((h) => families(average, h).join("|") === right.join("|"));
  assert.deepEqual([good[0], good.at(-1)], [0.65, 0.71]);
  assert.equal(average.find(({ a, b }) => a.length + b.length === 13)!.height.toFixed(2), "0.75");
  assert.deepEqual(families(climb(APART, "farthest"), 0.92)[1], "et,fi,hu");
  said(["Da 0.65 a 0.71", "si uniscono a 0.75", "distano 0.91, italiano e ungherese 0.90"], ["From 0.65 to 0.71", "join at 0.75", "are 0.91 apart, Italian and Hungarian 0.90"]);
});

test("the texts: costs and limits", () => {
  const n = ALL.length, pairs = (groups: number) => (groups * (groups - 1)) / 2, comparisons = Array.from({ length: n - 1 }, (_, i) => pairs(n - i)).reduce((a, b) => a + b);
  const groups = (["ward", "nearest"] as const).map((link) => cut(climbFast(table(SCALED), link), 3)), sizes = (own: number[], of: number[]) => [0, 1, 2].map((g) => of.filter((i) => own[i] === g).length);
  const all = SCALED.map((_, i) => i), right = [0, 1, 2].reduce((sum, g) => sum + Math.max(...["A", "C", "G"].map((s) => all.filter((i) => groups[0][i] === g && SPECIES[i] === s).length)), 0), crowd = Math.max(...sizes(groups[1], all));
  assert.equal(Math.round((pairs(100_000) * 8) / 1e9), 40);
  for (const [locale, sign, phrases] of [
    ["it", "de", (n: string) => [`farebbe ${n} confronti`, "chiedono 40 gigabyte solo per le distanze", `circa ${Math.round((pairs(342) * 8) / 1e3)} kB`, `metteva ${right} pinguini su 342 con la loro specie, «più vicini» ne lasciava ${crowd} tutti insieme`]],
    ["en", "en", (n: string) => [`would make ${n} comparisons`, "need 40 gigabytes for the distances alone", `about ${Math.round((pairs(342) * 8) / 1e3)} kB`, `put ${right} penguins out of 342 with their species, while “nearest” left ${crowd} all together`]],
  ] as const) {
    const text = textOf(locale);
    for (const phrase of [...phrases(comparisons.toLocaleString(sign)), `${pairs(n).toLocaleString(sign)} num`]) assert.ok(text.includes(phrase), `${locale}.mdx does not say "${phrase}"`);
  }
});
