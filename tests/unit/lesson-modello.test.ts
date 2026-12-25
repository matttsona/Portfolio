// tests/unit/lesson-modello.test.ts
// The lesson "Che cos'è un modello": its algorithm against a search written another way, its data against what is
// known of the source, and the numbers in its two texts against the code.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { test } from "node:test";
import { countErrors, learn, learned, midpoints, predict, walk, x, y } from "../../src/contents/learn/lessons/che-cos-e-un-modello/model.ts";
import { ASIDE, allBut, penguinsOf, YEARS } from "../../src/contents/learn/lessons/che-cos-e-un-modello/penguins.ts";

const folder = resolve(import.meta.dirname, "../../src/contents/learn/lessons/che-cos-e-un-modello");

/**
 * By brute force: every threshold in tenths of a mm that leaves something on both sides, from just above the shortest
 * to the longest, errors counted by species. One that puts every penguin on the same side is no candidate of the
 * search, as in CART and scikit-learn, and the lesson says so: on some data it would make fewer errors (below).
 */
function brute(x: readonly number[], y: readonly number[]): { errors: number; from: number; to: number } {
  const short = x.filter((_, i) => y[i] === 0), long = x.filter((_, i) => y[i] === 1);
  let found = { errors: Infinity, from: 0, to: 0 };
  for (let tenth = Math.min(...x) * 10 + 1; tenth <= Math.max(...x) * 10; tenth++) {
    const t = tenth / 10;
    const errors = short.filter((v) => !(v < t)).length + long.filter((v) => v < t).length;
    if (errors < found.errors) found = { errors, from: t, to: t };
    else if (errors === found.errors && Math.abs(found.to - (t - 0.1)) < 1e-6) found.to = t;
  }
  return found;
}
function agrees(x: number[], y: number[]): void {
  const best = learned(x, y), check = brute(x, y);
  assert.equal(best.errors, check.errors);
  assert.ok(best.t >= check.from - 1e-9 && best.t <= check.to + 1e-9, `${best.t} is not in ${check.from}–${check.to}`);
}

test("the rule: from the threshold up it is a Gentoo, the threshold included", () => {
  assert.deepEqual([204, 205, 206].map((length) => predict(length, 205)), [0, 1, 1]);
});

test("the search finds what brute force finds among the thresholds that split the data, on the lesson's data and on 300 random sets", () => {
  agrees(x, y);
  for (const year of YEARS) agrees(allBut(year).x, allBut(year).y);
  let seed = 7;
  const random = (n: number) => (seed = (seed * 48271) % 2147483647) % n;
  for (let round = 0; round < 300; round++) {
    const size = 2 + random(14);
    const xs = Array.from({ length: size }, () => 170 + random(20)), ys = xs.map(() => random(2));
    if (new Set(xs).size > 1) agrees(xs, ys);
  }
});

test("the limit of the search: a threshold outside all the penguins may do better, and is not tried", () => {
  const outside = (y: number[]) => Math.min(countErrors(x, y, 183), countErrors(x, y, 223));
  // All Gentoos, then the two species swapped: what a reader can write in the code panel.
  const gentoos = x.map(() => 1), swapped = y.map((v) => 1 - v);
  agrees(x, gentoos);
  assert.deepEqual([learned(x, gentoos), outside(gentoos)], [{ t: 187, errors: 1 }, 0]);
  agrees(x, swapped);
  assert.deepEqual([learned(x, swapped).errors, outside(swapped)], [7, 6]);
  // Not on the lesson's own data.
  for (const [xs, ys] of [[x, y], ...YEARS.map((year) => [allBut(year).x, allBut(year).y])]) {
    assert.ok(learned(xs, ys).errors < Math.min(ys.filter((v) => v).length, ys.filter((v) => !v).length));
  }
  said(
    ["La ricerca prova solo le soglie a metà fra due lunghezze vicine", "la ricerca imparerebbe 187 mm, con 1 errore, mentre una soglia di 183 mm non ne farebbe nessuno", "Fra le soglie provate, quella imparata ha l'errore più piccolo."],
    ["The search tries only the thresholds halfway between two neighbouring lengths", "the search would learn 187 mm, with 1 error, while a threshold of 183 mm would make none", "Of the thresholds tried, the learned one has the smallest error."],
  );
});

test("every sign of the code is explained beside the panel that shows it, or before", () => {
  const shown: Record<string, string[]> = {
    predict: ["export", "return", ">=", "? 1 : 0"],
    errors: ["let errors = 0", "for (", "<", "i++", "if (", "=", "==", "===", "!==", '1 == "1"', '1 === "1"', "errors = errors + 1", "x.length", "x[i]"],
    learn: ["const", "{ t: 0, errors: x.length + 1 }", "best.t", "of midpoints(x)", "function*", "yield"],
    midpoints: ["new Set(x)", "...", "sort", "(a, b) => a - b", "const middles = []", "push"],
  };
  for (const locale of ["it", "en"] as const) {
    const text = textOf(locale), section = text.slice(text.search(/^## (Il codice|The code)$/m));
    for (const [region, signs] of Object.entries(shown)) {
      const before = section.slice(0, section.indexOf(`region="${region}"`));
      const code = [...before.matchAll(/`([^`]+)`/g)].map(([, inline]) => inline);
      // (A sign that is part of others, as "=" is, has to be there alone.)
      const has = (sign: string) => (/^[=!<>]+$/.test(sign) ? code.includes(sign) : code.join("\n").includes(sign));
      for (const sign of signs) assert.ok(has(sign), `${locale}: "${sign}" is not explained before the panel "${region}"`);
    }
  }
});

test("what sets == and === apart: one may convert the values first, and the examples are true", () => {
  // As the browser reads them: TypeScript itself would stop at a number compared with a text.
  const answer = (code: string) => new Function(`return ${code}`)();
  assert.deepEqual(['1 == "1"', '1 === "1"', '1 !== "1"'].map(answer), [true, false, true]);
  said(
    ['Se sono di tipo diverso, prima può convertirli: `1 == "1"` è vero', 'senza convertire niente: `1 === "1"` è falso', '`1 !== "1"` è vero'],
    ['If their types differ, it may convert them first: `1 == "1"` is true', 'without converting anything: `1 === "1"` is false', '`1 !== "1"` is true'],
  );
});

test("the exercise on the wrong line can be answered without knowing how to program", () => {
  for (const locale of ["it", "en"] as const) {
    const [, rest] = textOf(locale).split('id="bug"'), exercise = rest.slice(0, rest.indexOf("</Exercise>"));
    const [question, answer] = exercise.split('<p slot="explain">'), [, code, reminder] = question.split(/```(?:ts)?\n/);
    const signs = [...reminder.matchAll(/`([^`]+)`/g)].map(([, inline]) => inline);
    // All the signs of the code are there, and only those: one that is not in the code would give the answer away.
    for (const sign of ["let", "=", "for", "<", "i++", "if", "===", "predict(x[i], t)", "y[i]", "x.length", "return"]) {
      assert.ok(code.includes(sign), `${locale}: "${sign}" is not in the code`);
      assert.ok(signs.includes(sign), `${locale}: "${sign}" is not in the reminder`);
    }
    assert.deepEqual(signs.filter((sign) => !code.includes(sign)), [], locale);
    // What the function should count is in the question; the sign it needs, only in the answer.
    assert.match(question, locale === "it" ? /quante volte la previsione è diversa dall'etichetta/ : /how many times the prediction differs from the label/);
    assert.ok(!question.includes("!=") && answer.includes("`!==`"), locale);
  }
});

test("the sign that repeats a list is explained before the Python example", () => {
  for (const locale of ["it", "en"] as const) assert.match(textOf(locale).split("```python")[0], /`\* 6`/, locale);
});

test("one candidate between each pair of neighbouring values; the first of equals is kept", () => {
  assert.deepEqual(midpoints([5, 1, 2, 2]), [1.5, 3.5]);
  assert.deepEqual(learned([1, 2, 3, 4], [0, 1, 0, 1]), { t: 1.5, errors: 1 });
  assert.deepEqual([...learn([1, 2, 3, 4], [0, 1, 0, 1])].map(({ errors }) => errors), [1, 2, 1]);
});

test("walking gives the count of countErrors", () => {
  for (const t of [180, 200, 204.5, 208, 230]) assert.equal([...walk(x, y, t)].at(-1)!.errors, countErrors(x, y, t));
});

test("the data: the counts of the source, without the two penguins that were not measured", () => {
  const { x, y } = penguinsOf(YEARS);
  assert.deepEqual([y.filter((v) => v === 0).length, y.filter((v) => v === 1).length], [152 - 1, 124 - 1]);
  assert.deepEqual([Math.min(...x), Math.max(...x)], [172, 231]);
});

test("the twelve of the worked example are among the penguins of 2007 and 2008", () => {
  const pool = allBut(ASIDE);
  const left = pool.x.map((length, i) => `${pool.y[i]} ${length}`);
  x.forEach((length, i) => {
    const at = left.indexOf(`${y[i]} ${length}`);
    assert.ok(at >= 0, `${y[i]} ${length} is not in the data`);
    left.splice(at, 1);
  });
});

// ---- The numbers in the texts ----

/** The text as it is read: plain spaces, plain apostrophes. */
const textOf = (locale: "it" | "en") => readFileSync(resolve(folder, `${locale}.mdx`), "utf-8").replace(/\r\n/g, "\n").replaceAll("\u00a0", " ").replaceAll("’", "'");
const said = (it: string[], en: string[]) => {
  for (const [locale, phrases] of [["it", it], ["en", en]] as const) {
    const text = textOf(locale);
    for (const phrase of phrases) assert.ok(text.includes(phrase), `${locale}.mdx does not say "${phrase}"`);
  }
};
const comma = (n: number, digits = 2) => String(Number(n.toFixed(digits))).replace(".", ",");
const point = (n: number, digits = 2) => String(Number(n.toFixed(digits)));
const TIMES = ["never", "once", "twice"];
const lengths = (x: number[], y: number[], t: number) => x.filter((length, i) => predict(length, t) !== y[i]);

test("the texts: the twelve penguins", () => {
  const best = learned(x, y), byHand = countErrors(x, y, 200);
  assert.deepEqual(best, { t: 204.5, errors: 1 });
  const same = Array.from({ length: 60 }, (_, i) => 175 + i).filter((t) => countErrors(x, y, t) === best.errors);
  assert.ok(x.some((length, i) => x.some((other, k) => length === 208 && other === 208 && y[i] !== y[k])));
  said(
    [`Il minimo è ${best.errors} errore, e lo ottieni con la linea fra ${same[0]} e ${same.at(-1)} mm`, "misurano tutti e due 208 mm", `questa regola sbaglia ${byHand} volte`, `ha scelto ${comma(best.t)} mm, con ${best.errors} errore. Il 200 scritto a mano ne faceva ${byHand}`, `impossibile, ${x.length + 1} errori su ${x.length}`],
    [`The lowest count is ${best.errors} error, with the line between ${same[0]} and ${same.at(-1)} mm`, "both measure 208 mm", `this rule is wrong ${TIMES[byHand]}`, `it chose ${point(best.t)} mm, with ${best.errors} error. The handwritten 200 made ${byHand}`, `impossible count, ${x.length + 1} errors out of ${x.length}`],
  );
  const sum = `${x.map((length, i) => Number(predict(length, 200) !== y[i])).join(" + ")} = ${byHand}`;
  assert.deepEqual(lengths(x, y, 200), [202, 208]);
  said([sum, "gli Adelia di 202 e di 208 mm"], [sum, "the Adélies of 202 and 208 mm"]);
});

test("the texts: all the penguins, and those kept aside", () => {
  const seen = allBut(ASIDE), fresh = penguinsOf([ASIDE]), best = learned(seen.x, seen.y), misses = countErrors(fresh.x, fresh.y, best.t);
  const n = seen.x.length, m = fresh.x.length, tries = midpoints(seen.x).length, adelies = seen.y.filter((v) => !v).length;
  assert.equal(best.errors, 1);
  assert.deepEqual(lengths(seen.x, seen.y, best.t), [208]);
  assert.deepEqual(lengths(fresh.x, fresh.y, best.t).sort(), [203, 210]);
  const old = countErrors(seen.x, seen.y, 200), oldFresh = countErrors(fresh.x, fresh.y, 200);
  said(
    [`${adelies} Adelia e ${n - adelies} papua, ${n} in tutto. Le soglie da provare diventano ${tries}`, `La soglia imparata è ${best.t} mm e sbaglia ${best.errors} pinguino su ${n}: un Adelia con la pinna di 208 mm. Con 200 mm gli errori sarebbero stati ${old}`, `${tries} soglie per ${n} pinguini fanno ${tries * n} confronti`, `i ${m} pinguini del 2009`, `Sui ${m} pinguini nuovi il modello sbaglia ${misses} volte, il ${comma((100 * misses) / m, 1)}%: un papua di 203 mm e un Adelia di 210 mm`, `${best.errors} volta su ${n}, lo ${comma((100 * best.errors) / n, 1)}%`, `200 mm | una persona | ${oldFresh} su ${m}`, `${best.t} mm | i dati del 2007 e 2008 | ${misses} su ${m}`],
    [`${adelies} Adélies and ${n - adelies} Gentoos, ${n} in all. There are now ${tries} thresholds to try`, `The learned threshold is ${best.t} mm, and it gets ${best.errors} penguin out of ${n} wrong: an Adélie with a 208 mm flipper. At 200 mm there would have been ${old} errors`, `${tries} thresholds times ${n} penguins is ${tries * n} comparisons`, `the ${m} penguins of 2009`, `On the ${m} new penguins the model is wrong ${TIMES[misses]}, or ${point((100 * misses) / m, 1)}% of the time: a Gentoo of 203 mm and an Adélie of 210 mm`, `${TIMES[best.errors]} out of ${n}, or ${point((100 * best.errors) / n, 1)}%`, `200 mm | a person | ${oldFresh} out of ${m}`, `${best.t} mm | the 2007 and 2008 data | ${misses} out of ${m}`],
  );
});

test("the texts: another year aside, and the tie", () => {
  const [a, b] = (["2007", "2008"] as const).map((year) => {
    const seen = allBut(year), fresh = penguinsOf([year]), best = learned(seen.x, seen.y);
    const ties = midpoints(seen.x).filter((t) => countErrors(seen.x, seen.y, t) === best.errors);
    return { best, ties, misses: countErrors(fresh.x, fresh.y, best.t), size: fresh.x.length };
  });
  assert.equal(a.misses, 0);
  assert.equal(b.ties.length, 2);
  said(
    [`Senza il 2007 la soglia imparata è ${comma(a.best.t)} mm`, `Senza il 2008 è ${comma(b.best.t)} mm e sbaglia ${b.misses} volte su ${b.size}`, `le soglie ${b.ties.map((t) => comma(t)).join(" e ")} mm fanno tutte e due ${b.best.errors} errori, e l'algoritmo tiene ${comma(b.best.t)}`],
    [`Without 2007 the learned threshold is ${a.best.t} mm`, `Without 2008 it is ${b.best.t} mm, with ${b.misses} errors out of ${b.size}`, `thresholds ${b.ties.join(" and ")} mm both make ${b.best.errors} errors, and the algorithm keeps ${b.best.t}`],
  );
});

test("the texts: costs and limits", () => {
  const seen = allBut(ASIDE), best = learned(seen.x, seen.y), n = seen.x.length, tries = midpoints(seen.x).length;
  const others = (["2007", "2008"] as const).map((year) => learned(allBut(year).x, allBut(year).y).t);
  const inCm = learned(seen.x.map((length) => length / 10), seen.y);
  assert.equal(inCm.errors, best.errors);
  for (const t of [208, 209]) assert.equal(countErrors([208, 208], [0, 1], t), 1);
  said(
    [`${tries} × ${n} = ${tries * n} confronti`, `${n} lunghezze e ${n} etichette, ${2 * n} numeri`, `«da ${best.t} mm in su è un papua»`, `in centimetri la soglia sarebbe ${comma(inCm.t)}`, `la soglia diventa ${others.map((t) => comma(t)).join(" o ")} mm`],
    [`${tries} × ${n} = ${tries * n} comparisons`, `${n} lengths and ${n} labels, ${2 * n} numbers`, `“${best.t} mm or more is a Gentoo”`, `in centimetres the threshold would be ${point(inCm.t)}`, `the threshold becomes ${others.map((t) => point(t)).join(" or ")} mm`],
  );
});

test("the exercises' answers", () => {
  assert.equal(countErrors([191, 206, 203, 214], [0, 0, 1, 1], 204.5), 2);
  const four: [number[], number[]] = [[188, 196, 204, 215], [0, 0, 1, 1]];
  assert.deepEqual([midpoints(four[0]), learned(...four)], [[192, 200, 209.5], { t: 200, errors: 0 }]);
  // The version with "===": it keeps the first threshold with the fewest right answers.
  const right = midpoints(x).map((t) => ({ t, right: x.length - countErrors(x, y, t) }));
  const picked = right.reduce((a, b) => (b.right < a.right ? b : a));
  assert.deepEqual(picked, { t: 187, right: 7 });
  assert.equal(countErrors(x, y, picked.t), 5);
  // Moving one penguin: what the explanation says.
  const moved = (from: number, to: number) => learned(x.map((v) => (v === from ? to : v)), y).t;
  assert.equal(moved(202, 204), 205.5);
  for (let to = 182; to <= 201; to++) assert.equal(moved(184, to), 204.5);
  for (let to = 209; to <= 225; to++) assert.equal(moved(222, to), 204.5);
  for (const from of [184, 197, 215, 222]) assert.notEqual(moved(from, 205), 204.5);
});

test("the Python example holds the same twelve penguins", () => {
  for (const locale of ["it", "en"] as const) {
    const python = /```python\n([\s\S]*?)```/.exec(textOf(locale))![1];
    assert.deepEqual([.../x = (\[[\s\S]*?\]\])/.exec(python)![1].matchAll(/\d+/g)].map(Number), x);
    assert.ok(python.includes(`# ${learned(x, y).t}`));
  }
});
