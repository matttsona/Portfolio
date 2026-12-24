// The lesson "Entropia e informazione": its calculations, and the numbers in its two texts against the code.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { test } from "node:test";
import { counts, entropy, surprise } from "../../src/contents/learn/lessons/entropia-e-informazione/model.ts";
import { ALL, BEFORE, clue, cross, extra, LENGTH, PLAIN, questions, SENTENCE, TREE, WORDS } from "../../src/contents/learn/lessons/entropia-e-informazione/samples.ts";

const close = (value: number, wanted: number, within: number, what = "") => assert.ok(Math.abs(value - wanted) <= within, `${what} ${value} is not ${wanted} ± ${within}`);

test("surprise and entropy", () => {
  assert.deepEqual([surprise(1), surprise(1 / 2), surprise(1 / 8), surprise(1 / 32)], [0, 1, 3, 5]);
  assert.equal(entropy(counts), 1.75);
  assert.deepEqual([entropy([5, 5]), entropy([3, 3, 3, 3]), entropy(Array(8).fill(1)), entropy([7, 0, 0])], [1, 2, 3, 0]);
  for (const other of [[1, 2, 3, 4], [9, 1, 1, 1], [5, 5, 5, 6]]) assert.ok(entropy(other) < 2);
  // Two things that have nothing to do with each other: their surprises add up.
  close(surprise(0.2 * 0.3), surprise(0.2) + surprise(0.3), 1e-9);
});

test("the questions: only the unequal boxes, one at a time, take fewer than two", () => {
  assert.deepEqual([questions("equal", "halves"), questions("equal", "single"), questions("unequal", "halves"), questions("unequal", "single")], [2, 2.25, 2, 1.75]);
});

test("Huffman's code: one symbol is never the beginning of another, and it is within a bit of the entropy", () => {
  const { leaves, joins } = TREE, times = leaves.map(({ count }) => count), H = entropy(times), mean = LENGTH / SENTENCE.length;
  assert.equal(times.reduce((a, b) => a + b, 0), SENTENCE.length);
  assert.equal(joins.length, leaves.length - 1);
  // (Kraft's sum: exactly 1 for a full tree.)
  assert.equal(leaves.reduce((sum, { depth }) => sum + 2 ** -depth, 0), 1);
  assert.ok(mean >= H && mean < H + 1);
  for (const a of leaves) for (const b of leaves) assert.ok(a.count <= b.count || a.depth <= b.depth, `${a.symbol} ${b.symbol}`);
});

test("a wrong belief always costs something, and never the same both ways", () => {
  for (const p of [0.05, 0.2, 0.5, 0.95]) {
    close(extra(p, p), 0, 1e-12);
    for (const q of [0.01, 0.3, 0.6, 0.99]) assert.ok(extra(p, q) > 0);
  }
  assert.notEqual(extra(0.5, 0.01).toFixed(2), extra(0.01, 0.5).toFixed(2));
});

/** A lesson's text as the reader finds it: the marks out, the signs plain. */
const textOf = (locale: string) => readFileSync(resolve(import.meta.dirname, `../../src/contents/learn/lessons/entropia-e-informazione/${locale}.mdx`), "utf-8")
  .replace(/<\/?(Term|Concept|En)[^>]*>/g, "").replace(/\s+/g, " ").replaceAll("’", "'").replaceAll("−", "-");
/** The Italian text has the comma where the English one has the point. */
function said(it: string[], en = it): void {
  for (const [locale, phrases] of [["it", it.map((phrase) => phrase.replace(/(\d)\.(\d)/g, "$1,$2"))], ["en", en]] as const) {
    const text = textOf(locale);
    for (const phrase of phrases) assert.ok(text.includes(phrase), `${locale}.mdx does not say "${phrase}"`);
  }
}

test("in the texts: the sentence", () => {
  const { leaves } = TREE, of = (symbol: string) => leaves.find((leaf) => leaf.symbol === symbol)!, long = PLAIN * SENTENCE.length;
  assert.deepEqual([leaves.length, PLAIN, of("a").count, of("m").count], [12, 4, 16, 1]);
  const mean = (LENGTH / SENTENCE.length).toFixed(2), H = entropy(leaves.map(({ count }) => count)).toFixed(2);
  said([`${SENTENCE.length} × 4 = ${long} bit`, `con ${of("a").depth} bit, la «m» con ${of("m").depth}. La frase occupa ${LENGTH} bit invece di ${long}, cioè ${mean} per simbolo`, `è ${H} bit`],
    [`${SENTENCE.length} × 4 = ${long} bits`, `with ${of("a").depth} bits, the “m” with ${of("m").depth}. The sentence takes ${LENGTH} bits instead of ${long}, that is ${mean} per symbol`, `is ${H} bits`]);
});

test("in the texts: the rain and the words", () => {
  const H = entropy([20, 80]).toFixed(3);
  assert.equal(cross(0.2, 0.5), 1);
  said([`Restano ${H} bit al giorno`, `1 - ${H} = ${extra(0.2, 0.5).toFixed(3)}`, `paghi ${extra(0.5, 0.01).toFixed(2)} bit in più`, `ne paghi ${extra(0.01, 0.5).toFixed(2)}`],
    [`leaves ${H} bits a day`, `1 - ${H} = ${extra(0.2, 0.5).toFixed(3)}`, `pay ${extra(0.5, 0.01).toFixed(2)} extra bits`, `you pay ${extra(0.01, 0.5).toFixed(2)}`]);
  const call = clue("call"), claim = clue("claim"), you = clue("you");
  assert.deepEqual([...WORDS].sort((a, b) => clue(b).told - clue(a).told)[0], "call");
  assert.deepEqual([ALL, call.spam, call.good, claim.spam, claim.good], [4070, 190, 137, 65, 0]);
  close(1 - call.share, 0.9, 0.03);
  const before = BEFORE.toFixed(3);
  said([`l'incertezza è ${before} bit`, `con ${call.told.toFixed(4)} bit`, `toglie solo ${you.told.toFixed(4)} bit`, `toglie ${claim.told.toFixed(4)} bit`, `scende da ${before} a ${call.without.toFixed(3)} bit`],
    [`the uncertainty is ${before} bits`, `with ${call.told.toFixed(4)} bits`, `removes only ${you.told.toFixed(4)} bits`, `removes ${claim.told.toFixed(4)} bits`, `goes down from ${before} to ${call.without.toFixed(3)} bits`]);
});
