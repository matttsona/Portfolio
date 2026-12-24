// tests/unit/learn-glossary.test.ts
// The glossary: its words come from the lessons by themselves, in the order of each language.
import assert from "node:assert/strict";
import { test } from "node:test";
import { buildCatalogue } from "../../src/contents/learn/catalogue.ts";
import { byLetter, glossaryWords, type GlossaryWord } from "../../src/contents/learn/glossary.ts";
import { concept, edit, sample } from "./learn-helpers.ts";

const named = (it: string, en = it): GlossaryWord => ({
  id: it, anchor: it, name: { it, en }, definition: { it, en }, lesson: { id: "l", title: { it, en }, url: "/l" }, course: "c", usedBy: [],
});
const shape = (letters: ReturnType<typeof byLetter>, locale: "it" | "en") => letters.map(({ letter, words }) => [letter, ...words.map(({ name }) => name[locale])]);

test("every word of the lessons that can be read, with where it is explained and who else names it", () => {
  const words = glossaryWords(buildCatalogue(sample(), { drafts: false })), find = (anchor: string) => words.find((word) => word.anchor === anchor);
  // ("split" is of a lesson still to come.)
  assert.deepEqual(words.map(({ anchor }) => anchor), ["model", "word", "word-error", "word-image", "kernel", "word-cnn", "word-smoothing", "word-series-cnn"]);
  assert.deepEqual(find("kernel")!.lesson, { id: "cnn", title: { it: "cnn", en: "cnn (en)" }, url: "/learn/ai/vision/cnn" });
  assert.equal(find("kernel")!.course, "vision");
  assert.deepEqual(find("kernel")!.usedBy.map(({ id, url }) => [id, url]), [["series-cnn", "/learn/ai/series/series-cnn"]]);
  assert.deepEqual(find("word")!.usedBy, [], "a word of a lesson's own is nobody else's");
});

test("a new word enters by itself, and leaves with its lesson", () => {
  const raw = sample();
  raw.published!.body = raw.published!.body.replace("/learn/ai/series/series-cnn\n", "");
  raw.concepts.push(concept("axis", "series-cnn"));
  edit(raw, "lessons", "series-cnn", { explains: ["axis"], status: "draft" });
  for (const file of raw.files) if (file.lesson === "series-cnn") file.body += '<Term id="axis">axis</Term>\n';
  const anchors = (drafts: boolean) => glossaryWords(buildCatalogue(raw, { drafts })).map(({ anchor }) => anchor);
  assert.ok(anchors(true).includes("axis"));
  assert.ok(!anchors(false).includes("axis"));
});

test("each language has its own order, and accents, capitals and spaces count as in a dictionary", () => {
  const words = [named("Potatura", "Pruning"), named("Età", "Age"), named("errore", "error"), named("Èra", "Era"), named("Errore standard", "Standard error"), named("Albero", "Tree"), named("K-means++"), named("K-means")];
  assert.deepEqual(shape(byLetter(words, "it"), "it"), [["A", "Albero"], ["E", "Èra", "errore", "Errore standard", "Età"], ["K", "K-means", "K-means++"], ["P", "Potatura"]]);
  assert.deepEqual(shape(byLetter(words, "en"), "en"), [["A", "Age"], ["E", "Era", "error"], ["K", "K-means", "K-means++"], ["P", "Pruning"], ["S", "Standard error"], ["T", "Tree"]]);
  assert.deepEqual(byLetter(words, "it").map(({ anchor }) => anchor), ["a", "e", "k", "p"]);
});

test("names that begin with a sign or a number stand together, at the end", () => {
  const letters = byLetter([named("ε-vicinato"), named("Zeta"), named("1-NN"), named("10-fold"), named("Asse")], "it");
  assert.deepEqual(shape(letters, "it"), [["A", "Asse"], ["Z", "Zeta"], ["#", "1-NN", "10-fold", "ε-vicinato"]]);
  assert.equal(letters.at(-1)!.anchor, "0");
});
