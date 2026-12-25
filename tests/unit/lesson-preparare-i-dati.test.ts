// The lesson "Preparare i dati": its calculations, some of the chains worked out again, and the numbers in its two texts
// against the code.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { test } from "node:test";
import { errorsOf } from "../../src/contents/learn/lessons/preparare-i-dati/chain.ts";
import { ages, apply, deviation, learn, mean, median, newAge, oneHot, quantile, SCALES } from "../../src/contents/learn/lessons/preparare-i-dati/model.ts";
import { ALL, type Passenger } from "../../src/contents/learn/lessons/preparare-i-dati/passengers.ts";
import { average, duel, errors, GAPS, leaks, METHODS, OUT, SCALINGS, WORDS } from "../../src/contents/learn/lessons/preparare-i-dati/results.ts";
import { AGES, bins, compare, DEAREST, facts, filled, nearest, scaled, SIX, TICKETS, vanish, WHYS, withDearest, WITHOUT } from "../../src/contents/learn/lessons/preparare-i-dati/samples.ts";
import { shuffled } from "../../src/scripts/learn/kit/trees/passengers.ts";

const close = (value: number, wanted: number, within: number, what = "") => assert.ok(Math.abs(value - wanted) <= within, `${what} ${value} is not ${wanted} ± ${within}`);
const short = (value: number, digits = 2) => String(Number(value.toFixed(digits)));

/** A lesson's text as the reader finds it: the marks out, the signs plain. */
const textOf = (locale: string) => readFileSync(resolve(import.meta.dirname, `../../src/contents/learn/lessons/preparare-i-dati/${locale}.mdx`), "utf-8")
  .replace(/<\/?(Term|Concept|En)[^>]*>/g, "").replace(/\s+/g, " ").replaceAll("’", "'").replaceAll("−", "-");
/** The Italian text has the comma where the English one has the point. */
function said(it: string[], en = it): void {
  for (const [locale, phrases] of [["it", it.map((phrase) => phrase.replace(/(\d)\.(\d)/g, "$1,$2"))], ["en", en]] as const) {
    const text = textOf(locale);
    for (const phrase of phrases) assert.ok(text.includes(phrase), `${locale}.mdx does not say "${phrase}"`);
  }
}

test("learning a column and using what it taught", () => {
  const learnt = learn([...ages, null]);
  assert.deepEqual([learnt.middle, short(learnt.center), short(learnt.spread)], [30, "30.83", "17.13"]);
  const put = apply([...ages, null], learnt);
  close(mean(put), 0, 1e-12);
  close(deviation(put), 1, 1e-12);
  assert.equal(learn([...ages, null, newAge, null]).middle, 34);
  assert.equal(learn([5, 5, 5]).spread, 1);
  assert.deepEqual(oneHot(["C", "Q", "Napoli"], ["S", "C", "Q"]), [[0, 1, 0], [0, 0, 1], [0, 0, 0]]);
  assert.deepEqual([quantile([1, 2, 3, 4], 0.25), quantile([1, 2, 3, 4], 0.75), median([4, 1])], [1.75, 3.25, 2.5]);
  assert.deepEqual(SCALES.minmax([7, 7]), { from: 7, by: 1 });
  said(["passa da 30 a 34"], ["goes from 30 to 34"]);
});

const missing = (of: (person: Passenger) => boolean, among: (person: Passenger) => boolean = () => true) => {
  const group = ALL.filter(among);
  return (100 * group.filter(of).length) / group.length;
};
const noAge = ({ age }: Passenger) => age === null;

test("in the texts: the gaps, column by column and group by group", () => {
  assert.deepEqual([ALL.length, AGES.length, WITHOUT.length, WITHOUT.filter((person) => person.class === 3).length, ALL.filter(({ survived }) => survived).length], [1309, 1046, 263, 208, 500]);
  const count = (of: (person: Passenger) => boolean) => ALL.filter(of).length;
  const rows = [[count(({ cabin }) => !cabin), "Cabina", "Cabin"], [count(noAge), "Età", "Age"], [count(({ port }) => port === null), "Porto", "Port"], [count(({ fare }) => fare === null), "Prezzo", "Price"]] as const;
  assert.deepEqual(rows.map(([gaps]) => gaps), [1014, 263, 2, 1]);
  const groups = [[1, 2, 3].map((one) => missing(noAge, (person) => person.class === one)), [1, 0].map((fate) => missing(noAge, ({ survived }) => survived === fate))].flat().map((share) => short(share, 1));
  said(
    [...rows.map(([gaps, name]) => `| ${name} | ${gaps} | ${short((100 * gaps) / 1309, 1)} |`), ...["1ª classe", "2ª classe", "3ª classe", "Sopravvissuti", "Morti"].map((name, i) => `| ${name} | ${groups[i]} |`)],
    [...rows.map(([gaps, , name]) => `| ${name} | ${gaps} | ${short((100 * gaps) / 1309, 1)} |`), ...["1st class", "2nd class", "3rd class", "Survived", "Died"].map((name, i) => `| ${name} | ${groups[i]} |`)],
  );
  const within = (one: number, fate: number) => short(missing(noAge, (person) => person.class === one && person.survived === fate), 1);
  said([`manca a ${within(3, 0)} morti su 100 e a ${within(3, 1)} sopravvissuti`, `in 1ª è ${within(1, 0)} contro ${within(1, 1)}`], [`${within(3, 0)} in 100 of those who died and ${within(3, 1)} in 100`, `in 1st it is ${within(1, 0)} against ${within(1, 1)}`]);
  // The gap between the two fates, and what is left of it inside each class, weighed by how many the class has.
  const gap = (one?: number) => {
    const [died, survived] = [0, 1].map((fate) => missing(noAge, (person) => (!one || person.class === one) && person.survived === fate));
    return died - survived;
  };
  const averaged = (weight: (died: number, survived: number, one: number) => number) => {
    const weights = [1, 2, 3].map((one) => weight(count((person) => person.class === one && !person.survived), count((person) => person.class === one && !!person.survived), one));
    return weights.reduce((sum, one, i) => sum + one * gap(i + 1), 0) / weights.reduce((sum, one) => sum + one, 0);
  };
  const noise = (one: number, fate: number, size: number) => ((share) => (share * (1 - share)) / size)(missing(noAge, (person) => person.class === one && person.survived === fate) / 100);
  // By class size, by the dead, by the survivors, all alike, Mantel and Haenszel's weights, and the inverse of the variance.
  const whole = gap(), inside = averaged((died, survived) => died + survived), ways = [inside, averaged((died) => died), averaged((_, survived) => survived), averaged(() => 1), averaged((died, survived) => (died * survived) / (died + survived)), averaged((died, survived, one) => 1 / (noise(one, 0, died) + noise(one, 1, survived)))];
  const [least, most] = [Math.min(...ways), Math.max(...ways)];
  assert.ok(1 - most / whole > 0.45 && 1 - least / whole < 0.65);
  said([`ci sono ${short(whole, 1)} punti`, `ne restano in media ${short(inside, 1)}.`, `si va da ${short(least, 1)} a ${short(most, 1)}: circa metà`], [`there are ${short(whole, 1)} points`, `${short(inside, 1)} are left on average`, `give ${short(least, 1)} to ${short(most, 1)}: about half`]);
  const cabins = count(({ cabin }) => cabin === 1), first = count((person) => person.cabin === 1 && person.class === 1);
  said([`${first} delle ${cabins} cabine note sono di 1ª`], [`${first} of the ${cabins} known cabins are in 1st`]);
  const alive = (known: number) => short(missing(({ survived }) => survived === 1, ({ cabin }) => cabin === known), 1);
  said([`sopravvisse il ${alive(1)}%, fra gli altri il ${alive(0)}%`], [`${alive(1)}% survived, of the others ${alive(0)}%`]);
});

test("the six passengers are real, and the price decides until the table is ready", () => {
  for (const six of SIX) {
    assert.ok(ALL.some((one) => one.class === six.class && one.woman === six.woman && one.age === six.age && one.port === six.port && one.siblings + one.parents === 0 && Math.abs(one.fare! - six.fare!) < 0.005), JSON.stringify(six));
  }
  assert.deepEqual([0, 1, 2, 3, 4, 5].map((a) => nearest(a, "full")), [1, 0, 1, 4, 3, 3]);
  assert.deepEqual([0, 1, 2, 3, 4, 5].map((a) => nearest(a, "ages")), [5, undefined, 0, 5, undefined, 0]);
  assert.deepEqual([nearest(0, "ready"), nearest(5, "ready"), nearest(3, "ready")], [5, 0, 4]);
  const far = (b: number, which: "full" | "ready") => short((compare(0, b, which) as { far: number }).far);
  said([`${far(5, "full")} contro ${far(1, "full")}`, `è F, a distanza ${far(5, "ready")}, mentre B è a ${far(1, "ready")}`], [`${far(5, "full")} against ${far(1, "full")}`, `is F, at a distance of ${far(5, "ready")}, while B is at ${far(1, "ready")}`]);
});

test("ages that disappear: the classes put right what depends on the class, not what depends on the age", () => {
  const truth = mean(AGES);
  for (const why of WHYS) for (const share of [0, 0.3, 0.6]) assert.equal(vanish(why, share).left.length, AGES.length - Math.round(share * AGES.length));
  for (const share of [0.1, 0.2, 0.3, 0.4, 0.5, 0.6]) {
    for (const value of [vanish("chance", share).mean, vanish("class", share).corrected]) close(value, truth, 1.2, `${share}`);
    if (share >= 0.3) assert.ok(truth - vanish("age", share).corrected > 2);
  }
  const old = vanish("age", 0.3), third = vanish("class", 0.4), [a, b, c, d] = [old.mean, old.corrected, third.mean, third.corrected].map((value) => short(value, 1));
  said([`da ${short(truth, 1)} a ${a}, e la correzione arriva appena a ${b}`, `la media sale a ${c}, corretta torna a ${d}`], [`from ${short(truth, 1)} to ${a}, and the correction only gets to ${b}`, `the mean rises to ${c}, and corrected it comes back to ${d}`]);
});

test("in the texts: what each way of filling in does to the ages", () => {
  const spread = (fill: "drop" | "mean" | "median" | "group") => short(facts(filled(fill)).spread, 1);
  assert.equal(spread("mean"), spread("median"));
  const at = (fill: "drop" | "mean") => bins(filled(fill), 2)[14].count;
  said([`scende da ${spread("drop")} a ${spread("group")} anni, con le altre due a ${spread("mean")}`, `${at("mean")} passeggeri fra 28 e 30 anni, quando quelli noti sono ${at("drop")}`, `passano da ${spread("drop")} a ${spread("mean")} anni`],
    [`from ${spread("drop")} to ${spread("group")} years, with the other two to ${spread("mean")}`, `${at("mean")} passengers between 28 and 30, when the known ones are ${at("drop")}`, `from ${spread("drop")} to ${spread("mean")} years`]);
});

test("one dear ticket: it crushes two scales out of three", () => {
  assert.equal(TICKETS.at(-1), 512.33);
  const wide = (price: number, scale: "minmax" | "standard" | "quartiles") => {
    const { low, high } = scaled(withDearest(price), scale);
    return high - low;
  };
  for (const price of DEAREST) close(wide(price, "quartiles"), 1, 1e-9);
  assert.deepEqual(DEAREST.filter((price) => wide(price, "minmax") < 0.01), [5123.3]);
  const last = scaled(withDearest(5123.3), "minmax");
  said([`fra 0 e ${last.values.at(-2)!.toFixed(3)}, e la metà centrale occupa ${wide(5123.3, "minmax").toFixed(3)}`], [`between 0 and ${last.values.at(-2)!.toFixed(3)}, and the middle half takes up ${wide(5123.3, "minmax").toFixed(3)}`]);
});

test("the chains: the results in the file are what the code gives", () => {
  for (const [gaps, words, scale] of [["median", "out", "none"], ["group", "hot", "standard"], ["flag", "order", "quartiles"]] as const) {
    for (const method of METHODS) assert.equal(errorsOf(1, method, { gaps, words, scale }), errors(method, gaps, words, scale)[0], `${method} ${gaps} ${words} ${scale}`);
    assert.equal(errorsOf(20, "knn", { gaps, words, scale }), errors("knn", gaps, words, scale)[19]);
  }
  for (const method of METHODS) for (const from of ["training", "everybody", "answer"] as const) assert.equal(errorsOf(2, method, { gaps: "group", words: "hot", scale: "standard" }, from), leaks[method][from][1]);
  // A scale never changes what the tree answers by more than a rounding.
  for (const gaps of GAPS) for (const words of WORDS) for (const scale of SCALINGS) errors("tree", gaps, words, scale).forEach((count, i) => close(count, errors("tree", gaps, words, "none")[i], 1));
});

test("in the texts: what each piece of the chain is worth", () => {
  const steps = [["median", "out", "none"], ["median", "hot", "none"], ["median", "hot", "standard"], ["group", "hot", "standard"], ["flag", "hot", "standard"]] as const;
  const all = steps.map(([gaps, words, scale]) => errors("knn", gaps, words, scale)), means = all.map((one) => short(average(one)));
  // The first two against the row above, the ways of filling in against the median.
  const after = (i: number) => duel(all[i], all[Math.min(i - 1, 2)]);
  assert.deepEqual(after(2), { fewer: 20, more: 0, same: 0 });
  said(
    [`| Solo i numeri, buchi con la mediana | ${means[0]} |`, `| ${means[1]} | meno errori in ${after(1).fewer} sorteggi, di più in ${after(1).more} (rispetto alla riga sopra) |`, `| ${means[2]} | meno errori in 20 sorteggi su 20 (rispetto alla riga sopra) |`, `| Mediana del gruppo | ${means[3]} | meno in ${after(3).fewer}, di più in ${after(3).more} (rispetto alla mediana) |`, `| ${means[4]} | meno in ${after(4).fewer}, di più in ${after(4).more} (rispetto alla mediana) |`],
    [`| Numbers only, gaps with the median | ${means[0]} |`, `| ${means[1]} | fewer errors in ${after(1).fewer} draws, more in ${after(1).more} (against the row above) |`, `| ${means[2]} | fewer errors in 20 draws out of 20 (against the row above) |`, `| Group's median | ${means[3]} | fewer in ${after(3).fewer}, more in ${after(3).more} (against the median) |`, `| ${means[4]} | fewer in ${after(4).fewer}, more in ${after(4).more} (against the median) |`],
  );
  const order = short(average(errors("knn", "median", "order", "standard")));
  said([`fa ${order} errori contro ${means[2]} delle tre colonne`], [`makes ${order} errors against ${means[2]} for the three columns`]);
  // The goal: which chains of KNN stay under 65.
  for (const gaps of GAPS) for (const words of WORDS) for (const scale of SCALINGS) assert.equal(average(errors("knn", gaps, words, scale)) < 65, words !== "out" && (scale === "minmax" || scale === "standard"), `${gaps} ${words} ${scale}`);
  // The quartiles are the worst of the three scales, and with 31 neighbours the other two change places.
  for (const gaps of GAPS) for (const words of WORDS) if (words !== "out") for (const scale of ["minmax", "standard"] as const) assert.ok(average(errors("knn", gaps, words, "quartiles")) > average(errors("knn", gaps, words, scale)));
  const wide = (["minmax", "standard"] as const).map((scale) => average(Array.from({ length: 20 }, (_, i) => errorsOf(i + 1, "knn", { gaps: "median", words: "hot", scale }, "training", 31))));
  assert.ok(average(errors("knn", "median", "hot", "standard")) < average(errors("knn", "median", "hot", "minmax")) && wide[0] < wide[1], wide.join(" "));
  const row = (from: "training" | "everybody" | "answer") => METHODS.map((method) => short(average(leaks[method][from]))).join(" | ");
  said([`| Sui 1000 dell'addestramento | ${row("training")} |`, `| Su tutti i 1309 | ${row("everybody")} |`, `la stessa sorte | ${row("answer")} |`], [`| On the 1000 to learn from | ${row("training")} |`, `| On all 1309 | ${row("everybody")} |`, `the same fate | ${row("answer")} |`]);
  // Whoever always answers "died".
  const always = average(Array.from({ length: 20 }, (_, i) => shuffled(ALL, i + 1).slice(-OUT).filter(({ survived }) => survived).length));
  close(always, 118, 1);
  const fares = ALL.flatMap(({ fare }) => fare ?? []);
  said([`«almeno ${short((26 - mean(fares)) / deviation(fares))}?»`], [`“at least ${short((26 - mean(fares)) / deviation(fares))}?”`]);
});

test("in the texts: the cost, counted", () => {
  said([`${1309 * 7} caselle`], [`${1309 * 7} cells`, `1309 × 9 = 11,781 numbers, ${Math.round((1309 * 9 * 8) / 1000)} kB`]);
  assert.equal(1309 * 9, 11781);
  assert.ok(textOf("it").includes("1309 × 9 = 11.781 numeri, 94 kB"));
  // A million rows by 10,000 towns, 8 bytes a cell; sparse: 8 + 4 bytes for each 1, and 4 for each row.
  assert.deepEqual([(1e6 * 1e4 * 8) / 1e9, (1e6 * (8 + 4 + 4)) / 1e6], [80, 16]);
  said(["sono 80 GB", "bastano 16 MB"], ["are 80 GB", "takes 16 MB"]);
});
