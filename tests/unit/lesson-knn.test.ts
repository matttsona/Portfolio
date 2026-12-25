// The lesson "I vicini più vicini: KNN": the method against a plain count, and the numbers in its two texts against
// the code. (The errors on the messages were also counted with NumPy: the same.)
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { test } from "node:test";
import { difference, nearest, rounds, squared, unshared, vote } from "../../src/contents/learn/lessons/knn/model.ts";
import { around, FAR, KEPT, WORDS } from "../../src/contents/learn/lessons/knn/messages.ts";
import { ASIDE, KNOWN, KS, LABELS, TWELVE, UNITS, useless, validate, type Unit } from "../../src/contents/learn/lessons/knn/penguins.ts";

const folder = resolve(import.meta.dirname, "../../src/contents/learn/lessons/knn");
const json = (path: string) => JSON.parse(readFileSync(resolve(folder, path), "utf-8"));
const textOf = (locale: "it" | "en") => readFileSync(resolve(folder, `${locale}.mdx`), "utf-8").replace(/\r\n/g, "\n").replaceAll("\u00a0", " ").replaceAll("’", "'").replace(/<\/?(En|Concept|Term)[^>]*>/g, "");
/** The Italian phrase is written with points: "0.132" is looked for as "0,132". */
function said(it: string[], en: string[]) {
  for (const [locale, phrases] of [["it", it.map((phrase) => phrase.replace(/(\d)\.(\d)/g, "$1,$2"))], ["en", en]] as const) {
    const text = textOf(locale);
    for (const phrase of phrases) assert.ok(text.includes(phrase), `${locale}.mdx does not say "${phrase}"`);
  }
}
const answer = (set: readonly { x: number; y: number; species: string }[], p: { x: number; y: number }, k: number, unit: Unit = "mm") => vote(nearest(set.map(UNITS[unit]), UNITS[unit](p), k).map(({ i }) => set[i].species));

test("the vote: the most win, in a tie the nearest", () => {
  assert.equal(vote(["A", "C", "C"]), "C");
  assert.equal(vote(["C", "A", "A", "C"]), "C");
  assert.equal(vote(["G", "C", "A"]), "G");
});

test("the twelve by hand", () => {
  assert.deepEqual(nearest(TWELVE, { x: 200, y: 45 }, 5).map(({ i, far }) => [TWELVE[i].species, far]), [["A", 9], ["A", 25], ["C", 26], ["A", 37], ["C", 45]]);
  assert.equal(squared({ x: 200, y: 45 }, { x: 195, y: 46 }), 26);
  assert.deepEqual([1, 5].map((k) => answer(TWELVE, { x: 195, y: 47 }, k)), ["C", "A"]);
  assert.equal(nearest(TWELVE, { x: 195, y: 47 }, 1)[0].far, 1);
  assert.equal(nearest(TWELVE, { x: 195, y: 47 }, 5).filter(({ i }) => TWELVE[i].species === "A").length, 3);
  // The list in the Python example is these twelve.
  for (const locale of ["it", "en"] as const) assert.deepEqual([...textOf(locale).matchAll(/\[(\d+), (\d+)\][,\]]/g)].slice(0, 12).map(([, x, y]) => [+x, +y]), TWELVE.map(({ x, y }) => [x, y]));
});

test("the penguins: counts, scales and k", () => {
  assert.deepEqual([KNOWN.length, ASIDE.length, LABELS.filter((s) => s === "C").length], [274, 68, 55]);
  const at = (unit: Unit, k: number) => validate(unit)[KS.indexOf(k)], scale = validate("scale");
  assert.deepEqual([at("mm", 5), at("cm", 5), at("scale", 5), scale[0], at("scale", 101), at("scale", 151)], [13, 33, 13, 15, 46, 58]);
  said(["da 13 a 33", "stessi 13 errori", "Con 101 vicini gli errori sono 46, con 151 sono 58", "gli errori sono 15"], ["from 13 to 33", "same 13 errors", "With 101 neighbours there are 46 errors, with 151 there are 58", "there are 15 errors"]);
  // Every k in the range, not only those of the slider.
  const rows = KNOWN.map(UNITS.scale).map(({ x, y }) => [x, y]), range = rounds(rows, LABELS, Array.from({ length: 29 }, (_, i) => i + 3));
  assert.deepEqual([Math.min(...range), Math.max(...range)], [9, 14]);
  said(["fra 9 e 14", "errori sono 3 con qualunque k fino a 51"], ["between 9 and 14 errors", "3 errors with any k up to 51"]);
  for (let k = 1; k <= 51; k++) assert.equal(ASIDE.filter((p) => answer(KNOWN, p, k, "scale") !== p.species).length, 3, `k ${k}`);
  assert.equal(KNOWN.filter((p) => answer(KNOWN, p, 1, "scale") !== p.species).length, 0);
  // The penguin of the scales.
  assert.ok(ASIDE.some(({ x, y, species }) => x === 185 && y === 47 && species === "C"));
  assert.deepEqual((["mm", "cm", "scale"] as const).map((unit) => answer(KNOWN, { x: 185, y: 47 }, 5, unit)), ["C", "A", "C"]);
});

test("the useless columns", () => {
  const file = json("data/colonne.json"), counts = [0, 50], draws = Array.from({ length: 20 }, (_, i) => useless(file.counts, i + 1));
  file.counts.forEach((_: number, i: number) => {
    assert.ok(Math.abs(draws.reduce((sum, rows) => sum + rows[i].errors / 20, 0) - file.errors[i]) < 0.006);
    assert.ok(Math.abs(draws.reduce((sum, rows) => sum + rows[i].near / 20, 0) - file.near[i]) < 0.0001);
  });
  const [none, fifty] = counts.map((count) => file.counts.indexOf(count)).map((i) => [(100 * file.errors[i] / 274).toFixed(1), (100 * file.near[i]).toFixed(0)]);
  assert.deepEqual([none, fifty], [["4.7", "6"], ["36.2", "76"]]);
  said(["il 36.2%, contro il 4.7%", "stava al 6%", "sta al 76%"], ["36.2%, against 4.7%", "be at 6%", "now at 76%"]);
});

test("the messages kept, and the two distances", () => {
  const before = JSON.parse(readFileSync(resolve(folder, "../regressione-logistica/data/words.json"), "utf-8"));
  assert.deepEqual([WORDS.join(" "), json("data/words.json").learnt], [before.words, before.learnt]);
  assert.deepEqual([KEPT.length, KEPT.filter(({ spam }) => spam).length], [4070, 476]);
  assert.ok(Math.abs(difference([1, 2, 3, 4], [2, 4, 9]) - 0.6) < 1e-12);
  assert.equal(unshared([1, 2, 3, 4], [2, 4, 9]), 3);
  const start = "Win a free phone! Call now";
  assert.deepEqual((["count", "share"] as const).map((far) => around(start, far, 5).filter(({ spam }) => spam).length), [1, 3]);
  assert.equal(around(start, "count", 5).filter(({ words }) => words.length === 1 && WORDS[words[0]] === "a").length, 2);
  // Short messages are almost all good.
  const short = KEPT.filter(({ words }) => words.length <= 3);
  assert.ok(short.length > 500 && short.filter(({ spam }) => spam).length / short.length < 0.03);
});

test("the errors on the messages", () => {
  const file = json("data/prova.json"), all = (rows: number[][]) => rows.map(([fp, fn]) => fp + fn), at = (k: number) => file.k.indexOf(k);
  const share = all(file.share.validation), count = all(file.count.validation);
  assert.deepEqual([Math.min(...share), share[at(5)], share[at(7)], share.filter((n) => n === 109).length, count[at(5)], count[at(7)], file.count.validation[at(51)]], [109, 109, 109, 2, 302, 316, [0, 469]]);
  assert.deepEqual(file.share.aside[at(7)], [5, 16]);
  said(["gli errori sono 109", "sono 302 e 316", "469 spam su 476", "gli errori sono 21, cioè 5 buoni bloccati e 16"], ["there are 109 errors", "are 302 and 316", "469 spam out of 476", "there are 21 errors, that is 5 good ones blocked and 16"]);
  // One round in five, run again from the start.
  for (const far of ["count", "share"] as const) {
    const others = KEPT.filter((_, j) => j % 5), one = KEPT.filter((_, i) => i % 50 === 0);
    const errors = one.filter(({ spam, words }) => {
      const near = others.map((other, j) => ({ j, d: FAR[far](words, other.words) })).sort((a, b) => a.d - b.d || a.j - b.j).slice(0, 7);
      return near.filter(({ j }) => others[j].spam).length * 2 > 7 !== spam;
    }).length;
    assert.ok(far === "count" ? errors >= 3 : errors <= 5, `${far}: ${errors} of ${one.length}`);
  }
});

test("the guarantee of a single neighbour", () => {
  assert.equal((0.9 * 0.1 + 0.1 * 0.9).toFixed(2), "0.18");
  said(["= 0.18"], ["= 0.18"]);
});

test("the texts: costs and limits", () => {
  // The whole archive: a bit for each yes or no, or eight bytes for each number.
  const cells = KEPT.length * WORDS.length, bits = Math.round(cells / 8 / 1e3), numbers = (cells * 8) / 1e6, product = `${KEPT.length} × ${WORDS.length}`;
  said(
    [`Per un messaggio sono ${KEPT.length} distanze`, `caselle: ${bits} kB se ognuna è un sì o un no in un bit, ${numbers.toFixed(1)} MB se è un numero da 8 byte`],
    [`For one message that is ${KEPT.length} distances`, `cells: ${bits} kB if each is a yes or a no in one bit, ${numbers.toFixed(1)} MB if it is an 8-byte number`],
  );
  assert.ok(textOf("it").includes(`${product} = ${cells.toLocaleString("de")} caselle`) && textOf("en").includes(`${product} = ${cells.toLocaleString("en")} cells`));
});
