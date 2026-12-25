// tests/unit/lesson-errori.test.ts
// The lesson "I tipi di errore": its counts against the same counts made another way, its data against the source, and
// the numbers in its two texts against the code.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { test } from "node:test";
import { accuracy, among, area, cellOf, chosen, f1, f1Of, HIGHEST, LOWEST, outcomes, precision, recall, roc, sort, total, x, y } from "../../src/contents/learn/lessons/tipi-di-errore/model.ts";
import { aside, learning, type People } from "../../src/contents/learn/lessons/tipi-di-errore/people.ts";

const folder = resolve(import.meta.dirname, "../../src/contents/learn/lessons/tipi-di-errore");
const file = JSON.parse(readFileSync(resolve(folder, "data/hcv.json"), "utf-8")) as { donors: number[]; patients: number[] };
const near = (value: number, expected: number) => assert.ok(Math.abs(value - expected) < 1e-9, `${value} is not ${expected}`);

/** The same four counts, a group at a time. */
function byGroup({ x, y }: People, t: number) {
  const donors = x.filter((_, i) => y[i] === 0), patients = x.filter((_, i) => y[i] === 1);
  const fp = donors.filter((v) => !(v < t)).length, tp = patients.filter((v) => !(v < t)).length;
  return { tp, fp, fn: patients.length - tp, tn: donors.length - fp };
}
/** The cheapest whole threshold, the lowest of equals, by sorting them all. */
function cheapest(people: People, missed: number, alarm: number) {
  return Array.from({ length: 101 }, (_, i) => i + 20).map((t) => {
    const { fn, fp } = byGroup(people, t);
    return { t, cost: missed * fn + alarm * fp };
  }).sort((a, b) => a.cost - b.cost || a.t - b.t)[0];
}

test("the counts and the search agree with a simpler calculation", () => {
  for (const people of [aside, learning, { x, y }]) {
    for (let t = 10; t <= 330; t++) assert.deepEqual(outcomes(people.x, people.y, t), byGroup(people, t));
    for (const [missed, alarm] of [[1, 1], [10, 1], [1, 20], [5, 2], [3, 7]]) assert.deepEqual(chosen(people.x, people.y, missed, alarm), cheapest(people, missed, alarm));
  }
  assert.deepEqual([...sort(x, y, 40)].at(-1)!.cells, outcomes(x, y, 40));
  for (let t = 20; t < 90; t += 7) near(f1(outcomes(aside.x, aside.y, t)), f1Of(precision(outcomes(aside.x, aside.y, t)), recall(outcomes(aside.x, aside.y, t))));
  assert.ok(Number.isNaN(precision(outcomes(x, y, Infinity))));
});

test("the area under the curve is the share of pairs in which the patient's value is higher", () => {
  const donors = aside.x.filter((_, i) => !aside.y[i]), patients = aside.x.filter((_, i) => aside.y[i]);
  let sum = 0;
  for (const p of patients) for (const d of donors) sum += p > d ? 1 : p === d ? 0.5 : 0;
  near(area(roc(aside.x, aside.y)), sum / (donors.length * patients.length));
  said(["Qui vale 0,94"], ["Here it is 0.94"]);
  assert.equal(area(roc(aside.x, aside.y)).toFixed(2), "0.94");
});

test("the data: the counts of the source, and two halves that share nobody", () => {
  assert.deepEqual([file.donors.length, file.patients.length], [533, 24 + 21 + 30]);
  const sorted = (list: number[]) => [...list].sort((a, b) => a - b);
  for (const [label, group] of [[0, file.donors], [1, file.patients]] as const) {
    assert.deepEqual(sorted([...learning.x.filter((_, i) => learning.y[i] === label), ...aside.x.filter((_, i) => aside.y[i] === label)]), sorted(group));
  }
  // The twelve are among those kept aside.
  const pool = aside.x.map((v, i) => `${aside.y[i]} ${v}`);
  x.forEach((v, i) => assert.ok(pool.includes(`${y[i]} ${v}`), `${y[i]} ${v} is not in the data`));
});

// ---- The numbers in the texts ----

/** The text as it is read: plain spaces, plain apostrophes. */
const textOf = (locale: "it" | "en") => readFileSync(resolve(folder, `${locale}.mdx`), "utf-8").replace(/\r\n/g, "\n").replaceAll("\u00a0", " ").replaceAll("’", "'");
function said(it: string[], en: string[]) {
  for (const [locale, phrases] of [["it", it], ["en", en]] as const) {
    const text = textOf(locale);
    for (const phrase of phrases) assert.ok(text.includes(phrase), `${locale}.mdx does not say "${phrase}"`);
  }
}
const point = (share: number) => String(Number((100 * share).toFixed(1)));
const comma = (share: number) => point(share).replace(".", ",");
const at = (people: People, t: number) => outcomes(people.x, people.y, t);

test("the texts: always no, and the lines with the same errors", () => {
  const never = at(aside, Infinity);
  assert.deepEqual([total(at(learning, 53)), never], [304, { tp: 0, fp: 0, fn: 38, tn: 266 }]);
  assert.equal(accuracy(never), 0.875);
  const same = Array.from({ length: 41 }, (_, i) => i + 20).filter((t) => at(aside, t).fp + at(aside, t).fn === 27);
  assert.deepEqual(same, [38, 40]);
  assert.deepEqual([at(aside, 38), at(aside, 100)], [{ tp: 32, fp: 21, fn: 6, tn: 245 }, { tp: 12, fp: 1, fn: 26, tn: 265 }]);
  said(["266 donatori e 38 pazienti", "266 risposte giuste su 304", "Ce ne sono due: a 38 e a 40. A 38 i 27 errori sono 21 donatori", "e 6 pazienti", "risponde sì a 1 donatore e no a 26 pazienti"],
    ["266 donors and 38 patients", "266 right answers out of 304", "There are two: at 38 and at 40. At 38 the 27 errors are 21 donors", "and 6 patients", "says yes to 1 donor and no to 26 patients"]);
});

test("the texts: the twelve", () => {
  assert.deepEqual([outcomes(x, y, 40), outcomes(x, y, 35), outcomes(x, y, 36).fn], [{ tp: 2, fp: 2, fn: 1, tn: 7 }, { tp: 3, fp: 3, fn: 0, tn: 6 }, 1]);
  assert.deepEqual([chosen(x, y, 10, 1).t, chosen(x, y, 1, 1).t, cellOf(31, 1, 40)], [32, 43, "fn"]);
  said(["7 esclusi, 2 falsi allarmi, 1 sfuggito e 2 trovati", "la soglia deve scendere a 35", "Con 10 e 1 la soglia è 32; metti `missed` a 1 e diventa 43"],
    ["7 cleared, 2 false alarms, 1 missed and 2 found", "has to come down to 35", "With 10 and 1 the threshold is 32; set `missed` to 1 and it becomes 43"]);
});

test("the texts: the learned threshold, the three measures and F1", () => {
  const best = chosen(learning.x, learning.y, 1, 1), cells = at(aside, best.t), low = at(aside, 16), other = at(aside, 38);
  assert.deepEqual([best, cells, low], [{ t: 53, cost: 10 }, { tp: 23, fp: 4, fn: 15, tn: 262 }, { tp: 38, fp: 256, fn: 0, tn: 10 }]);
  assert.ok(at(aside, 17).fn > 0);
  said(
    [`285 / 304, il ${comma(accuracy(cells) + 1e-9)}%`, `23 / 27, l'${comma(precision(cells))}%`, `23 / 38, il ${comma(recall(cells))}%`, `38 / 294, il ${comma(precision(low))}%`, `| Precisione | ${comma(precision(other))}% | ${comma(precision(cells))}% |`, `| Richiamo | ${comma(recall(other))}% | ${comma(recall(cells))}% |`, `| F1 | ${comma(f1(other))}% | ${comma(f1(cells))}% |`],
    [`285 / 304, or ${point(accuracy(cells) + 1e-9)}%`, `23 / 27, or ${point(precision(cells))}%`, `23 / 38, or ${point(recall(cells))}%`, `38 / 294, or ${point(precision(low))}%`, `| Precision | ${point(precision(other))}% | ${point(precision(cells))}% |`, `| Recall | ${point(recall(other))}% | ${point(recall(cells))}% |`, `| F1 | ${point(f1(other))}% | ${point(f1(cells))}% |`],
  );
  assert.ok(f1Of(100, 34) >= 50 && f1Of(100, 33) < 50);
});

test("the texts: the threshold moves, and the costs", () => {
  const [high, step, low] = [53, 54, 31].map((t) => at(learning, t));
  assert.deepEqual([high, low], [{ tp: 28, fp: 1, fn: 9, tn: 266 }, { tp: 36, fp: 51, fn: 1, tn: 216 }]);
  assert.deepEqual([step.fp, step.fn], [1, 10]);
  // Recall never rises with the threshold.
  for (let t = 20; t < 120; t++) assert.ok(recall(at(learning, t + 1)) <= recall(at(learning, t)));
  assert.deepEqual(chosen(learning.x, learning.y, 10, 1), { t: 31, cost: 61 });
  assert.deepEqual([chosen(learning.x, learning.y, 1, 20).t, at(learning, 61).fp, at(learning, 61).fn], [61, 0, 14]);
  const cost = (t: number) => 10 * at(aside, t).fn + at(aside, t).fp;
  said(
    [`dal ${comma(precision(high))}% al ${comma(precision(step))}%`, `| 4 | 15 | 19 | ${cost(53)} |`, `| ${at(aside, 31).fp} | ${at(aside, 31).fn} | 60 | ${cost(31)} |`, "la soglia sale a 61: nessun falso allarme e 14 sfuggiti", "trovare 8 pazienti in più e costa 50 falsi allarmi in più"],
    [`from ${point(precision(high))}% to ${point(precision(step))}%`, `| 4 | 15 | 19 | ${cost(53)} |`, `| ${at(aside, 31).fp} | ${at(aside, 31).fn} | 60 | ${cost(31)} |`, "the threshold rises to 61: no false alarms and 14 missed", "finds 8 more patients and costs 50 more false alarms"],
  );
});

test("the texts: when ill people are rare", () => {
  const many = among(125, at(aside, 38)), few = among(10, at(aside, 38));
  assert.deepEqual([many.tp, many.fp, few.tp, few.fp], [105, 69, 8, 78]);
  for (const ill of [5, 10]) assert.ok(precision(among(ill, at(aside, 38))) < 0.1);
  assert.ok(precision(among(15, at(aside, 38))) >= 0.1);
  assert.equal(Math.round((1000 * 47) / 8200), 6);
  said([`105 trovati e 69 falsi allarmi. Con 10 malati su 1000 i trovati sono 8 e i falsi allarmi 78: la precisione scende al ${comma(precision(few))}%`],
    [`105 found and 69 false alarms. With 10 ill people in 1000 the found are 8 and the false alarms 78: precision falls to ${point(precision(few))}%`]);
});

test("the texts: costs and limits", () => {
  const n = aside.x.length, tries = HIGHEST - LOWEST + 1, all = tries * n, thousands = (locale: string) => all.toLocaleString(locale);
  const [low, high, learned] = [38, 100, 53].map((t) => at(aside, t)), patients = learned.tp + learned.fn;
  assert.deepEqual([low.fp + low.fn, high.fp + high.fn], [27, 27]);
  const missed = aside.x.filter((v, i) => aside.y[i] && v < 53).sort((a, b) => a - b), [far, close] = [missed[0], missed.at(-1)!];
  const [plain, heavy] = [1, 10].map((cost) => chosen(learning.x, learning.y, cost, 1).t);
  const rare = [patients * (1000 / n), 10].map((ill) => precision(among(ill, low)));
  assert.ok(Number.isNaN(precision({ tp: 0, fp: 0, fn: patients, tn: n - patients })));
  said(
    [`qui ${n} confronti. Per provare le ${tries} soglie da ${LOWEST} a ${HIGHEST} si riconta ogni volta: O(soglie × casi), ${tries} × ${n} = ${thousands("it")}`, `i pazienti sfuggiti sono ${low.fn} in un caso e ${high.fn} nell'altro`, `«ne trova ${learned.tp} su ${patients}»`, `un paziente a ${String(close).replace(".", ",")} e uno a ${String(far).replace(".", ",")} sono sfuggiti`, `la soglia scende da ${plain} a ${heavy}`, `qui dal ${Math.round(100 * rare[0])}% al ${comma(rare[1])}%`, `con ${patients} pazienti, uno in più o in meno sposta il richiamo di ${comma(1 / patients)} punti`],
    [`here ${n} comparisons. Trying the ${tries} thresholds from ${LOWEST} to ${HIGHEST} means counting again each time: O(thresholds × cases), ${tries} × ${n} = ${thousands("en")}`, `it misses ${low.fn} patients in one case and ${high.fn} in the other`, `“it finds ${learned.tp} out of ${patients}”`, `a patient at ${close} and one at ${far} are missed`, `the threshold drops from ${plain} to ${heavy}`, `here from ${Math.round(100 * rare[0])}% to ${point(rare[1])}%`, `with ${patients} patients, one more or one fewer moves recall by ${point(1 / patients)} points`],
  );
});

test("the Python example holds the same twelve people", () => {
  for (const locale of ["it", "en"] as const) {
    const python = /```python\n([\s\S]*?)```/.exec(textOf(locale))![1];
    const list = (name: string) => JSON.parse(new RegExp(`^${name} = (\\[.*\\])$`, "m").exec(python)![1]);
    assert.deepEqual([list("x"), list("y")], [x, y]);
    const { tn, fp, fn, tp } = outcomes(x, y, 40);
    assert.ok(python.includes(`[[${tn} ${fp}]`) && python.includes(`[${fn} ${tp}]]`) && python.includes(`# ${precision({ tn, fp, fn, tp })}`) && python.includes(`# ${recall({ tn, fp, fn, tp })}`));
  }
});
