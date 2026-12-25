// tests/unit/learn-glossary.test.ts
// The glossary and the formula sheet: words and formulas come from the lessons by themselves.
import assert from "node:assert/strict";
import { test } from "node:test";
import { buildCatalogue } from "../../src/contents/learn/catalogue.ts";
import { formulaMark, readTexts, takeFormulas, textMark, type FormulaText } from "../../src/contents/learn/formulas.ts";
import { byLetter, glossaryWords, type GlossaryWord } from "../../src/contents/learn/glossary.ts";
import { languageAnchors, nameInAddress } from "../../src/contents/learn/sections.ts";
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

const gini = (name?: string): FormulaText => ({ name, words: "L’indice è 1 − p²", signs: '<math display="block"><mi data-symbol="G">G</mi></math>', legend: [{ symbol: "G", sign: "G", text: "l’indice <3 --> fine" }, { symbol: "p", sign: "p", text: "la parte" }] });
const text = (...parts: (string | FormulaText)[]) => parts.map((part) => (typeof part === "string" ? part : formulaMark(part))).join("");
const h2 = (id: string, title = id) => `<h2 id="${id}">${title}</h2>`;

test("the formulas are taken from the two texts whole, each with its name and its address in the lesson", () => {
  const english: FormulaText = { ...gini("Gini index"), words: "The index is 1 − p²", legend: [{ symbol: "p", sign: "p", text: "the share" }, { symbol: "G", sign: "G", text: "the index" }] };
  const [formula, ...rest] = takeFormulas({ it: text(h2("uno"), "<p>Prima.</p><div>", gini("Indice di Gini"), "</div>"), en: text(h2("one"), english) }, { it: "L", en: "L" });
  assert.equal(rest.length, 0);
  assert.deepEqual([formula.name, formula.named], [{ it: "Indice di Gini", en: "Gini index" }, true]);
  assert.deepEqual(formula.anchor, { it: "formula-indice-di-gini", en: "equation-gini-index" });
  assert.deepEqual(formula.words, { it: "L’indice è 1 − p²", en: "The index is 1 − p²" });
  assert.equal(formula.signs.it, gini().signs);
  assert.deepEqual(formula.legend[0], { symbol: "G", sign: { it: "G", en: "G" }, text: { it: "l’indice <3 --> fine", en: "the index" } }, "by its sign, not by its place");
});

test("a formula without a name has that of its section, or of the lesson before the first one", () => {
  const it = text(gini(), h2("la-regola", "La <button>regola</button> &amp; <code>t</code>"), gini(), gini("Perché, così?")), en = text(gini(), h2("the-rule", "The rule"), gini(), gini("Why, so?"));
  const formulas = takeFormulas({ it, en }, { it: "Lezione", en: "Lesson" });
  assert.deepEqual(formulas.map(({ name, named }) => [name.it, name.en, named]), [["Lezione", "Lesson", false], ["La regola & t", "The rule", false], ["Perché, così?", "Why, so?", true]]);
  assert.deepEqual(formulas.map(({ anchor }) => anchor.it), ["formula-1", "formula-2", "formula-perche-cosi"]);
});

test("the lesson gives its formulas the same addresses, and two with one name are told apart", () => {
  const names = ["Regola di Bayes", undefined, "Regola di Bayes"];
  // (As Astro writes them: an empty attribute without its value.)
  const lesson = languageAnchors(names.map((name) => `<div class="formula" data-formula${name ? `="${nameInAddress(name)}"` : ""}>`).join(""), "it");
  const taken = takeFormulas({ it: text(...names.map(gini)), en: text(...names.map(gini)) }, { it: "L", en: "L" });
  assert.deepEqual([...lesson.matchAll(/ id="([^"]+)"/g)].map(([, id]) => id), taken.map(({ anchor }) => anchor.it));
  assert.deepEqual(taken.map(({ anchor }) => anchor.en), ["equation-regola-di-bayes", "equation-2", "equation-regola-di-bayes-2"]);
});

test("two languages with different formulas, or different signs, are refused", () => {
  assert.throws(() => takeFormulas({ it: text(h2("uno", "Uno"), gini()), en: h2("one") }, { it: "L", en: "L" }), /"Uno": 1 formulas in Italian, 0/);
  assert.throws(() => takeFormulas({ it: text(gini("G")), en: text({ ...gini("G"), legend: gini().legend.slice(1) }) }, { it: "L", en: "L" }), /"G".*signs/);
});

test("the texts of the lessons are told apart on their way to the sheet", () => {
  const html = `x${textMark("uno", "it")}<p>1</p>${textMark("uno", "en")}<p>one</p>${textMark("due", "it")}<p>2</p>${textMark("due", "en")}`;
  assert.deepEqual([...readTexts(html)], [["uno", { it: "<p>1</p>", en: "<p>one</p>" }], ["due", { it: "<p>2</p>", en: "" }]]);
  assert.equal(readTexts("").size, 0);
});
