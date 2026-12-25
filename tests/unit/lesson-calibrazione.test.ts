// tests/unit/lesson-calibrazione.test.ts
// The lesson "Probabilità di cui fidarsi": its totals made again from the words of the messages, its corrections
// against other ways to the same result, and the numbers in its two texts against the code.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { test } from "node:test";
import { correct, drawer, DRAWERS, fitted, groups, steps, test as judged, VERSIONS } from "../../src/contents/learn/lessons/calibrazione/filter.ts";
import { brier, climb, costOf, errors, isotonic, logLoss, platt, probability, share, spam, stairs, type Row } from "../../src/contents/learn/lessons/calibrazione/model.ts";

const lessons = resolve(import.meta.dirname, "../../src/contents/learn/lessons");
const close = (value: number, wanted: number, within: number) => assert.ok(Math.abs(value - wanted) <= within, `${value} is not ${wanted} ± ${within}`);

/** All the messages, each with its words (of the 300), from the lesson on logistic regression. */
const file = JSON.parse(readFileSync(resolve(lessons, "regressione-logistica/data/words.json"), "utf-8")) as { learnt: string; aside: string };
const messages = [file.learnt, file.aside].flatMap((lines) => lines.split(" ").map((line) => ({ y: Number(line[0]), words: new Set([...line.slice(1)].map((letter) => letter.charCodeAt(0) - 256)) })));
/** Another draw of the three groups: the filter learns from the first, and gives its totals on the other two. */
function deal(seed: number): { correct: Row[]; judged: Row[] } {
  let ticket = seed;
  const mixed = messages.map((message) => ({ message, ticket: (ticket = (ticket * 48271) % 2147483647) })).sort((a, b) => a.ticket - b.ticket).map(({ message }) => message);
  const learnt = mixed.slice(0, 1696), sizes = [0, 1].map((y) => learnt.filter((m) => m.y === y).length);
  const often = [0, 1].map((y) => Array.from({ length: 300 }, (_, w) => (learnt.filter((m) => m.y === y && m.words.has(w)).length + 1) / (sizes[y] + 2)));
  const total = ({ words }: (typeof messages)[number]) => often[0].reduce((sum, good, w) => sum + (words.has(w) ? Math.log(often[1][w] / good) : Math.log((1 - often[1][w]) / (1 - good))), Math.log(sizes[1] / sizes[0]));
  const rows = (part: typeof messages) => part.map((m) => ({ total: total(m), y: m.y }));
  return { correct: rows(mixed.slice(1696, 3392)), judged: rows(mixed.slice(3392)) };
}
const inOrder = (rows: readonly Row[]) => rows.map(({ total, y }) => [y, total]).sort((a, b) => a[0] - b[0] || a[1] - b[1]);

test("the totals kept are those of the filter on the real messages", () => {
  assert.equal(messages.length, 5087);
  const made = deal(1);
  for (const [kept, again] of [[correct, made.correct], [judged, made.judged]]) {
    assert.equal(kept.length, again.length);
    const right = inOrder(again);
    inOrder(kept).forEach(([y, total], i) => {
      assert.equal(y, right[i][0]);
      close(total, right[i][1], 0.0051);
    });
  }
});

test("Platt's two numbers are the lowest point of the loss, wherever one looks from", () => {
  const least = logLoss(correct, fitted);
  for (const [da, db] of [[0.01, 0], [-0.01, 0], [0, 0.05], [0, -0.05], [0.2, 0.3], [-0.2, 1]]) assert.ok(logLoss(correct, { a: fitted.a + da, b: fitted.b + db }) > least);
  // There the errors promised of each kind are those that happen: as many spam expected as there are.
  close(correct.reduce((sum, { total, y }) => sum + VERSIONS.platt(total) - y, 0), 0, 1e-6);
  // Two groups, one total each: the probability can only be the share.
  const two = [...Array.from({ length: 10 }, (_, i) => ({ total: 1, y: Number(i < 8) })), ...Array.from({ length: 10 }, (_, i) => ({ total: -1, y: Number(i < 3) }))], curve = platt(two);
  close(probability(1, curve.a, curve.b), 0.8, 1e-6);
  close(probability(-1, curve.a, curve.b), 0.3, 1e-6);
});

/** The least squares that never go down, by their other definition: the highest of the means up to here of the lowest from here. */
const byMeans = (values: number[]) => values.map((_, i) => {
  const mean = (from: number, to: number) => values.slice(from, to + 1).reduce((sum, v) => sum + v, 0) / (to - from + 1);
  return Math.max(...Array.from({ length: i + 1 }, (_, from) => Math.min(...Array.from({ length: values.length - i }, (_, k) => mean(from, i + k)))));
});
test("the steps are the best that never go down: the code of the text, and the one on the real messages", () => {
  const rows = [spam, [1, 0, 0], [0, 1], [1, 1, 0, 1, 0, 0, 1], [0, 1, 0, 1, 1, 0, 0, 1, 1]];
  for (const row of rows) {
    const last = [...isotonic(row)].at(-1)!, wide = last.flatMap((step) => Array<number>(step.count).fill(share(step)));
    byMeans(row).forEach((value, i) => close(wide[i], value, 1e-12));
    const rule = climb(stairs(row.map((y, total) => ({ total, y }))));
    byMeans(row).forEach((value, i) => close(rule(i), value, 1e-12));
  }
  assert.ok(steps.every((step, i) => !i || step.share > steps[i - 1].share));
  // Equal totals, equal answers.
  assert.deepEqual(stairs([{ total: 0, y: 1 }, { total: 0, y: 0 }]), [{ from: 0, share: 0.5, count: 2 }]);
});

const textOf = (locale: string) => readFileSync(resolve(lessons, `calibrazione/${locale}.mdx`), "utf-8").replace(/<\/?(Term|Concept|En)[^>]*>/g, "").replace(/\s+/g, " ").replaceAll("’", "'").replaceAll("−", "-");
/** The Italian text has the comma where the English one has the point. */
function said(it: string[], en: string[]): void {
  for (const [locale, phrases] of [["it", it.map((phrase) => phrase.replace(/(\d)\.(\d)/g, "$1,$2"))], ["en", en]] as const) {
    const text = textOf(locale);
    for (const phrase of phrases) assert.ok(text.includes(phrase), `${locale}.mdx does not say "${phrase}"`);
  }
}
const one = (value: number) => value.toFixed(1);

test("in the texts: promised and made", () => {
  const all = errors(correct, VERSIONS.raw), [doubt, , , certain] = DRAWERS.map((_, d) => drawer(correct, VERSIONS.raw, d)), over = errors(certain, VERSIONS.raw), low = errors(doubt, VERSIONS.raw);
  said(
    [`Oltre il 99% ci sono ${certain.length} messaggi. Il filtro promette ${one(over.promised)} errori in tutto, e ne fa ${over.made}. In totale ne promette ${one(all.promised)} e ne fa ${all.made}`, `ne promette ${one(low.promised)} e ne fa ${low.made}`],
    [`Over 99% there are ${certain.length} messages. The filter promises ${one(over.promised)} errors in all, and makes ${over.made}. In total it promises ${one(all.promised)} and makes ${all.made}`, `it promises ${one(low.promised)} and makes ${low.made}`],
  );
  // Only there it makes fewer.
  assert.deepEqual(DRAWERS.map((_, d) => errors(drawer(correct, VERSIONS.raw, d), VERSIONS.raw)).map(({ promised, made }) => made < promised), [true, false, false, false]);
  const share = messages.filter(({ y }) => y).length / messages.length;
  said([`spam all'${one(100 * share)}%`], [`${one(100 * share)}% spam`]);
});

test("in the texts: the groups, the two numbers, the final test", () => {
  const at = (total: number) => groups.find((group) => one(group.total) === String(total))!, left = at(-4.2), right = at(1.7), says = (total: number) => 100 * VERSIONS.raw(total);
  said(
    [`il filtro dice ${one(says(left.total))}%, e gli spam sono ${left.spam} su ${left.count}, il ${one(100 * left.share)}%`, `dice ${says(right.total).toFixed(0)}%, e sono ${right.spam} su ${right.count}, il ${one(100 * right.share)}%`, `che valeva ${one(says(left.total))}% ora vale ${one(100 * VERSIONS.platt(left.total))}%`, `è ${logLoss(correct, fitted).toFixed(4)} con \`a\` = ${fitted.a.toFixed(2)} e \`b\` = ${fitted.b.toFixed(2)}`],
    [`the filter says ${one(says(left.total))}%, and there are ${left.spam} spam out of ${left.count}, or ${one(100 * left.share)}%`, `it says ${says(right.total).toFixed(0)}%, and there are ${right.spam} out of ${right.count}, or ${one(100 * right.share)}%`, `that was given ${one(says(left.total))}% is now given ${one(100 * VERSIONS.platt(left.total))}%`, `is ${logLoss(correct, fitted).toFixed(4)} with \`a\` = ${fitted.a.toFixed(2)} and \`b\` = ${fitted.b.toFixed(2)}`],
  );
  // Squares above the line on the left of zero, under it on the right.
  for (const { total, share, count } of groups) if (count > 30 && share > 0 && share < 1) assert.equal(share > VERSIONS.raw(total), total < 0, `${total}`);
  assert.ok(logLoss(correct, { a: 0.6, b: -0.1 }) <= 0.075 && logLoss(correct, { a: 1, b: 0 }) > 0.075);

  const [raw, curve, climbed] = (["raw", "platt", "stairs"] as const).map((version) => ({ ...errors(judged, VERSIONS[version]), brier: brier(judged, VERSIONS[version]).toFixed(4) }));
  const row = ({ promised, made }: { promised: number; made: number }) => `| ${one(promised)} | ${made} |`;
  said([`| Del filtro ${row(raw)}`, `| Con Platt ${row(curve)}`, `| Con i gradini ${row(climbed)}`], [`| The filter's ${row(raw)}`, `| With Platt ${row(curve)}`, `| With the steps ${row(climbed)}`]);
  const last = DRAWERS.length - 1, before = errors(drawer(judged, VERSIONS.raw, last), VERSIONS.raw), after = errors(drawer(judged, VERSIONS.platt, last), VERSIONS.platt);
  assert.equal(before.promised.toFixed(0), "1");
  said([`prometteva 1 errore e ne faceva ${before.made}. Con Platt ne promette ${one(after.promised)} e ne fa ${after.made}`], [`it promised 1 error and made ${before.made}. With Platt it promises ${one(after.promised)} and makes ${after.made}`]);
  const [high, low] = [{ a: 1, b: 0 }, fitted].map((version) => logLoss(judged, version).toFixed(4));
  said([`${raw.brier} per il filtro, ${curve.brier} con Platt, ${climbed.brier} con i gradini`, `da ${high} a ${low}`], [`${raw.brier} for the filter, ${curve.brier} with Platt, ${climbed.brier} with the steps`, `from ${high} to ${low}`]);
});

test("the texts: costs and limits", () => {
  // Each round of Platt's search goes once through the rows (its loss is added up another way).
  let rounds = 0;
  const watched = new Proxy(correct, { get: (rows, key) => (key === Symbol.iterator && rounds++, Reflect.get(rows, key)) });
  assert.deepEqual(platt(watched), fitted);
  const n = correct.length, comparisons = 1000 * Math.round((n * Math.log2(n)) / 1000);
  // (In the order of the draw: the rows kept in the file are almost in order already.)
  let compared = 0;
  deal(1).correct.sort((p, q) => (compared++, p.total - q.total));
  close(compared, comparisons, 0.2 * comparisons);
  assert.ok((2 * Math.log2(2 * n)) / Math.log2(n) < 2.2);
  // Totals that one threshold separates: the steeper the curve, the lower the loss, without end.
  const apart = [-2, -1, 1, 2].map((total) => ({ total, y: total > 0 ? 1 : 0 })), losses = [1, 2, 5, 10, 20].map((a) => logLoss(apart, { a, b: 0 }));
  assert.ok(losses.every((loss, i) => !i || loss < losses[i - 1]));

  // The first step: no spam in it, but some among the messages of the final test.
  const [first, second] = steps, under = judged.filter(({ total }) => total < second.from);
  assert.equal(first.share, 0);
  // Fewer messages to correct with, over the twenty draws.
  const draws = Array.from({ length: 20 }, (_, i) => deal(i + 1));
  const mean = (score: (draw: (typeof draws)[number]) => number) => (draws.reduce((sum, draw) => sum + score(draw), 0) / draws.length).toFixed(4);
  const bent = (rows: Row[]): ((total: number) => number) => (({ a, b }) => (total: number) => probability(total, a, b))(platt(rows));
  const few = mean((draw) => brier(draw.judged, bent(draw.correct.slice(0, 100)))), all = mean((draw) => brier(draw.judged, bent(draw.correct)));
  const raw = mean((draw) => brier(draw.judged, VERSIONS.raw)), fewSteps = mean((draw) => brier(draw.judged, climb(stairs(draw.correct.slice(0, 100)))));
  // Where spam is 2%, the corrected probabilities promise more of it than there is.
  const spamHere = correct.filter(({ y }) => y).length / n, given = (y: number) => judged.filter((row) => row.y === y).reduce((sum, { total }, _, { length }) => sum + VERSIONS.platt(total) / length, 0);
  assert.ok(0.02 * given(1) + 0.98 * given(0) > 1.25 * 0.02);
  said(
    [`Qui bastano ${rounds} giri su ${n} totali`, `qui circa ${comparisons} confronti`, `al massimo ${n - 1} unioni`, `qui sono ${steps.length}, quindi ${2 * steps.length} numeri`, `${first.count} messaggi su ${n} finiscono nel primo`, `ci cadono ${under.length} messaggi, e ${under.filter(({ y }) => y).length} sono spam`, `da ${raw} a ${few} con Platt e a ${fewSteps} con i gradini`, `con ${n} Platt arriva a ${all}`, `con l'${one(100 * spamHere)}% di spam`],
    [`Here ${rounds} rounds over ${n} totals`, `here about ${comparisons} comparisons`, `at most ${n - 1} merges`, `here there are ${steps.length}, so ${2 * steps.length} numbers`, `${first.count} messages out of ${n} end up in the first one`, `${under.length} messages fall on it, and ${under.filter(({ y }) => y).length} are spam`, `from ${raw} to ${few} with Platt and to ${fewSteps} with the steps`, `with ${n} Platt gets to ${all}`, `with ${one(100 * spamHere)}% spam`],
  );
});

test("in the texts: the costs over twenty draws, and the draw where the filter does better", () => {
  const prices = [1, 5, 10, 20, 50], sums = prices.map(() => [0, 0]);
  for (let seed = 1; seed <= 20; seed++) {
    const { correct, judged } = deal(seed), curve = platt(correct);
    prices.forEach((price, i) => {
      sums[i][0] += costOf(judged, VERSIONS.raw, price);
      sums[i][1] += costOf(judged, (total) => probability(total, curve.a, curve.b), price);
    });
  }
  // (Whole costs over twenty draws: a mean may end exactly on a 5, and goes up.)
  const mean = (sum: number) => one(Math.round(sum / 2) / 10);
  const rows = prices.map((price, i) => `| ${((100 * price) / (price + 1)).toFixed(0)}% | ${mean(sums[i][0])} | ${mean(sums[i][1])} |`);
  said(rows, rows);
  const here = [VERSIONS.raw, VERSIONS.platt].map((rule) => costOf(judged, rule, 10));
  said([`${here[0]} contro ${here[1]}`], [`${here[0]} against ${here[1]}`]);
});
