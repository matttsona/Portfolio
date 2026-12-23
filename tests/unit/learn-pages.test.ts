// tests/unit/learn-pages.test.ts
// The parts of the lesson page that need no browser: its sections, and the reader's progress.
import assert from "node:assert/strict";
import { test } from "node:test";
import { formulaSigns, languageAnchors, pairSections, splitSections } from "../../src/contents/learn/sections.ts";
import { isCompleted, isSeen, readProgress, readSolved, solvedOf, withSolved } from "../../src/scripts/learn/progress-store.ts";

test("a text is cut at its headings, and the ids are plain ASCII", () => {
  const { intro, sections } = splitSections('<p>Prima.</p><h2 id="perché-serve">Perché <code>t</code> serve</h2><p>Uno</p><h3>Dentro</h3><h2 id="e-poi">E poi</h2><div><p>Due</p></div>');
  assert.equal(intro, "<p>Prima.</p>");
  assert.deepEqual(sections, [
    { id: "perche-serve", title: "Perché <code>t</code> serve", name: "Perché <code>t</code> serve", html: "<p>Uno</p><h3>Dentro</h3>" },
    { id: "e-poi", title: "E poi", name: "E poi", html: "<div><p>Due</p></div>" },
  ]);
});

test("the contents get a title without its links and buttons", () => {
  const [section] = splitSections('<h2 id="il-kernel">Il <button popovertarget="concept-kernel">kernel</button></h2>').sections;
  assert.equal(section.name, "Il kernel");
  assert.match(section.title, /<button/);
});

test("ids stay apart when only an accent told them apart", () => {
  const { sections } = splitSections('<h2 id="è">È</h2><h2 id="e">E</h2><h2 id="e-1">E</h2><h2 id="日本">日本</h2><h2 id="top">Top</h2>');
  assert.deepEqual(sections.map(({ id }) => id), ["e", "e-2", "e-1", "section-4", "top-2"]);
});

test("a heading inside another block is refused by name", () => {
  assert.throws(() => splitSections('<h2 id="a">Uno</h2><details><h2 id="b">Due</h2></details>'), /"Uno".*###/s);
});

test("the two languages share one section, with the Italian id", () => {
  const { sections } = pairSections('<h2 id="la-regola">La regola</h2><p>uno</p>', '<h2 id="the-rule">The rule</h2><p>one</p>');
  assert.equal(sections.length, 1);
  assert.equal(sections[0].id, "la-regola");
  assert.equal(sections[0].en.title, "The rule");
  assert.throws(() => pairSections('<h2 id="a">A</h2>', ""), /sections/);
});

test("the words a text explains get an address of their own in each language, and so do the signs", () => {
  const html = '<strong class="term" data-term="dato">Dato</strong><a class="to-recap" data-term-back="dato">x</a><button type="button" data-symbol="x" data-sign></button><button data-symbol="x" data-sign></button>';
  assert.equal(
    languageAnchors(html, "it"),
    '<strong class="term" id="parola-dato" data-term="dato">Dato</strong><a class="to-recap" href="#definizione-dato" data-term-back="dato">x</a><button type="button" id="segno-x" data-symbol="x" data-sign></button><button data-symbol="x" data-sign></button>',
  );
  assert.match(languageAnchors(html, "en"), /id="word-dato".*href="#definition-dato".*id="sign-x"/);
});

test("the signs of the formulas, each once, with the words of its first legend", () => {
  const entry = (symbol: string, sign: string, text: string) => `<button type="button" data-symbol="${symbol}" data-sign aria-pressed="false" data-astro-cid-a><span class="sign" data-astro-cid-a>${sign}</span><span data-astro-cid-a>${text}</span></button>`;
  assert.deepEqual(formulaSigns(`<ul>${entry("E", "E(t)", "l’errore")}</ul><p>a</p><ul>${entry("n", "n", "quanti &lt; 3")}${entry("E", "E(t)", "ancora")}</ul>`), [
    { symbol: "E", sign: "E(t)", text: "l’errore" },
    { symbol: "n", sign: "n", text: "quanti &lt; 3" },
  ]);
  assert.deepEqual(formulaSigns("<p>niente</p>"), []);
});

test("progress survives anything found in the storage", () => {
  for (const bad of [null, "", "{", "null", "3", '"x"', "[1]", '{"a":"1","b":null}']) assert.deepEqual(readProgress(bad), {}, String(bad));
  assert.deepEqual(readProgress('{"regola":2,"sparita":1,"rotta":"x"}'), { regola: 2, sparita: 1 });
});

test("a lesson is seen until its version grows", () => {
  assert.equal(isSeen({ regola: 2 }, "regola", 2), true);
  assert.equal(isSeen({ regola: 1 }, "regola", 2), false);
  assert.equal(isSeen({}, "regola", 1), false);
  assert.equal(isSeen({}, "constructor", 1), false);
});

test("a lesson is completed when every exercise it has today has been answered right", () => {
  const ids = ["a", "b"], one = withSolved({}, "regola", 2, ids, "b");
  assert.deepEqual(one, { regola: { version: 2, of: 2, right: ["b"] } });
  assert.equal(isCompleted(solvedOf(one, "regola", 2)), false);
  const both = withSolved(withSolved(one, "regola", 2, ids, "a"), "regola", 2, ids, "a");
  assert.deepEqual(both.regola.right, ["a", "b"]);
  assert.equal(isCompleted(solvedOf(both, "regola", 2)), true);
  // Rewritten since, never tried, or not a lesson: nothing.
  for (const [lesson, version] of [["regola", 3], ["errore", 1], ["constructor", 1]] as const) assert.equal(solvedOf(both, lesson, version), null);
  assert.equal(isCompleted(null), false);
  assert.deepEqual(withSolved(both, "regola", 3, ids, "a").regola, { version: 3, of: 2, right: ["a"] });
  // An exercise that is gone does not count.
  assert.deepEqual(withSolved(both, "regola", 2, ["a", "c"], "a").regola, { version: 2, of: 2, right: ["a"] });
  for (const bad of [null, "{", "[1]", '{"a":1,"b":{"version":1},"c":{"version":1,"of":2,"right":[3]}}']) assert.deepEqual(readSolved(bad), {}, String(bad));
});
