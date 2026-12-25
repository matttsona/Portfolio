// The lesson "Vettori, matrici e distanze": its calculations, and the numbers in its two texts against the code.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { test } from "node:test";
import { DISTANCES, FILMS, MOVES, nearest, PEOPLE, ROWS, type Distance } from "../../src/contents/learn/lessons/vettori-e-matrici/films.ts";
import { cosine, dot, euclidean, length, manhattan, multiply, tastes, times } from "../../src/contents/learn/lessons/vettori-e-matrici/model.ts";

const NAMES = Object.keys(DISTANCES) as Distance[];
const film = (id: string) => [...FILMS.find((one) => one.id === id)!.at];
const order = (mine: number[]) => FILMS.map(({ id, at }) => ({ id, score: dot([...at], mine) })).sort((a, b) => b.score - a.score);

test("lengths, angles and distances", () => {
  assert.equal(length([3, 4]), 5);
  assert.equal(length([6, -8]), 10);
  assert.equal(cosine([1, 0], [0, 3]), 0);
  assert.equal(cosine([2, 1], [-4, -2]).toFixed(9), "-1.000000000");
  assert.deepEqual([euclidean([2, 2], [5, -2]), manhattan([2, 2], [5, -2])], [5, 7]);
  // The dot product is the two lengths times the cosine; the squared distance, the squared lengths less twice the dot.
  const a = [2, -1, 4], b = [3, 5, -2];
  assert.ok(Math.abs(dot(a, b) - length(a) * length(b) * cosine(a, b)) < 1e-9);
  assert.ok(Math.abs(euclidean(a, b) ** 2 - (dot(a, a) + dot(b, b) - 2 * dot(a, b))) < 1e-9);
});

test("the matrix times the vector, step by step and at once", () => {
  const steps = [...multiply(ROWS, tastes)].length, last = [...multiply(ROWS, tastes)].at(-1);
  assert.equal(steps, 12);
  assert.deepEqual(last, times(ROWS, tastes));
  assert.deepEqual(last, [8, 14, 6, -20]);
});

test("the four matrices: where they send a point, and which cannot be undone", () => {
  for (const [name, [[a, b], [c, d]]] of Object.entries(MOVES)) {
    // (2, 3) goes to 2 times the first column plus 3 times the second.
    assert.deepEqual(times(MOVES[name as keyof typeof MOVES], [2, 3]), [2 * a + 3 * b, 2 * c + 3 * d]);
    assert.equal(a * d - b * c === 0, name === "flat", name);
  }
  assert.deepEqual(times([[2, 0], [1, 1]], [3, 4]), [6, 7]);
});

test("nobody is the nearest with a tie, or from nowhere", () => {
  assert.equal(nearest([0, 0], "cosine"), null);
  assert.equal(nearest([4, 4], "euclidean")!.id, "ada");
});

/** A lesson's text as the reader finds it: the marks out, the signs plain. */
const textOf = (locale: string) => readFileSync(resolve(import.meta.dirname, `../../src/contents/learn/lessons/vettori-e-matrici/${locale}.mdx`), "utf-8")
  .replace(/<\/?(Term|Concept|En)[^>]*>/g, "").replace(/\s+/g, " ").replaceAll("’", "'").replaceAll("−", "-");
/** The Italian text has the comma where the English one has the point. */
function said(it: string[], en = it): void {
  for (const [locale, phrases] of [["it", it.map((phrase) => phrase.replace(/(\d)\.(\d)/g, "$1,$2"))], ["en", en]] as const) {
    const text = textOf(locale);
    for (const phrase of phrases) assert.ok(text.includes(phrase), `${locale}.mdx does not say "${phrase}"`);
  }
}

test("in the texts: the films and the scores", () => {
  assert.deepEqual([film("escape"), film("silence")], [[3, 3], [-2, -4]]);
  said(["«Fuga» è (3; 3)", "«Silenzio» è (-2; -4)", `3 × 3 + 1 × 3 = ${dot([3, 1], film("escape"))}`], ["“Escape” is (3, 3)", "“Silence” is (-2, -4)", "3 × 3 + 1 × 3 = 12"]);
  assert.equal(order([-1, -4])[0].id, "silence");
  assert.ok(order([-1, -4])[0].score > order([-1, -4])[1].score);
  assert.equal(dot([2, -1], [3, 4]), 2);
  // Twice the tastes: twice the scores, the same order.
  assert.deepEqual(order([4, 2]), order([2, 1]).map(({ id, score }) => ({ id, score: 2 * score })));
  said([`«Fuga» ha ${dot([2, 1], film("escape"))}, con (4; 2) ha ${dot([4, 2], film("escape"))}`], ["“Escape” has 9, with (4, 2) it has 18"]);
});

test("in the texts: from (2, 2) every distance picks another person", () => {
  assert.deepEqual(NAMES.map((name) => nearest([2, 2], name)!.id), ["bruno", "carla", "ada"]);
  const row = (name: Distance) => PEOPLE.map(({ at }) => Number(Math.max(0, DISTANCES[name]([2, 2], [...at])).toFixed(2))).join(" | ");
  said([`| Euclidea | ${row("euclidean")} | Bruno |`, `| Manhattan | ${row("manhattan")} | Carla |`, `| Coseno | ${row("cosine")} | Ada |`], [`| Euclidean | ${row("euclidean")} | Bruno |`, `| Manhattan | ${row("manhattan")} | Carla |`, `| Cosine | ${row("cosine")} | Ada |`]);
  assert.deepEqual([dot([2, 2], [5, 5]), dot([2, 2], [2, 2]), dot([5, 5], [5, 5])], [20, 8, 50]);
  assert.deepEqual(NAMES.map((name) => nearest([4, 4], name)!.id), ["ada", "ada", "ada"]);
});

test("in the texts: the third taste that puts the volcano first", () => {
  const first = Array.from({ length: 11 }, (_, i) => i - 5).filter((fright) => {
    const [volcano, ...others] = times(ROWS, [3, 1, fright]);
    return volcano > Math.max(...others);
  });
  assert.deepEqual(first, [2, 3, 4]);
  const level = times(ROWS, [3, 1, 1]), caught = times(ROWS, [3, 1, 5]);
  assert.deepEqual([level[0], level[1], caught[0], caught[3]], [11, 11, 15, 15]);
  said(["Bastano 2, 3 o 4", "sono pari a 11", "lo raggiunge a 15"], ["2, 3 or 4 will do", "are level at 11", "catches up at 15"]);
});

test("in the texts: costs and limits", () => {
  const steps = [...multiply(ROWS, tastes)].length, [films, columns, people] = [1000, 50, 200], cells = films * columns;
  assert.equal(steps, ROWS.length * ROWS[0].length);
  assert.ok(Number.isNaN(cosine([0, 0], [3, 3])));
  // The tie at 11: a film of action only, and one of action and comedy.
  assert.deepEqual([ROWS[0], ROWS[1]], [[4, -2, 1], [3, 3, -1]]);
  assert.deepEqual(times(ROWS, [3, 1, 1]).slice(0, 2), [11, 11]);
  said(
    [`${ROWS.length} × ${ROWS[0].length} = ${steps} nella tabella dei film, ${films} × ${columns} = ${cells} per un catalogo vero. Con i gusti di ${people} persone insieme si moltiplica ancora per ${people}, e sono ${(cells * people) / 1e6} milioni`, `il catalogo da ${cells} occupa ${(cells * 8) / 1000} kB`, "con i gusti (3; 1; 1) «Vulcano» e «Fuga» sono pari a 11"],
    [`${ROWS.length} × ${ROWS[0].length} = ${steps} in the table of films, ${films} × ${columns} = ${cells} for a real catalogue. With the tastes of ${people} people at once you multiply by ${people} again, and they are ${(cells * people) / 1e6} million`, `the catalogue of ${cells} takes up ${(cells * 8) / 1000} kB`, "with the tastes (3, 1, 1) “Volcano” and “Escape” are level at 11"],
  );
});
