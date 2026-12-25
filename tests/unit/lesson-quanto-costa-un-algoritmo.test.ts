// The lesson "Quanto costa un algoritmo": its algorithms, and the numbers in its two texts against the code.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { test } from "node:test";
import { insertionSort, list, mergeSort, search } from "../../src/contents/learn/lessons/quanto-costa-un-algoritmo/model.ts";
import {
  addTenths, arranged, CARDS, CEILINGS, COLUMNS, comparisons, cost, deal, distances, growth, holdsFrom, holdsUntil, inWords, LAPTOP, type Law, looks, MASSES, plain, POWERS, PROGRAMS, race, READING, SIZES, SPEEDS, stillIn,
} from "../../src/contents/learn/lessons/quanto-costa-un-algoritmo/samples.ts";

const close = (value: number, wanted: number, within: number, what = "") => assert.ok(Math.abs(value - wanted) <= within, `${what} ${value} is not ${wanted} ± ${within}`);
const insertion = (list: number[]) => comparisons(insertionSort(list)), merging = (list: number[]) => comparisons(mergeSort(list));

test("searching by halves: found every time, in no more looks than the formula says", () => {
  for (const n of [1, 2, 7, 8, 100, 1000]) {
    const cards = Array.from({ length: n }, (_, i) => 3 * i), most = cards.map((wanted) => comparisons(search(cards, wanted)));
    assert.equal(Math.max(...most), looks(n));
    for (const wanted of cards) assert.equal(cards[[...search(cards, wanted)].at(-1)!], wanted);
    assert.ok(comparisons(search(cards, 1)) <= looks(n));
  }
  assert.deepEqual([100, 200, 1e6].map(looks), [7, 8, 20]);
});

test("the cards: in order, the same for the same game, and the ones left always hide the number", () => {
  for (let game = 6; game < 60; game++) {
    const { cards, wanted } = deal(game);
    assert.deepEqual(deal(game), { cards, wanted });
    assert.ok(cards.length === CARDS && cards.every((card, i) => i === 0 || card > cards[i - 1]) && cards[0] >= 1 && cards.at(-1)! <= 999);
    const turned: number[] = [];
    let left = CARDS;
    for (const i of search(cards, wanted)) {
      turned.push(i);
      const { first, last } = stillIn(cards, wanted, turned), at = cards.indexOf(wanted);
      assert.ok(first <= at && at <= last && last - first + 1 <= Math.max(1, Math.floor(left / 2)));
      left = last - first + 1;
    }
    assert.equal(left, 1);
  }
  // The first game takes all seven.
  const { cards, wanted } = deal(6);
  assert.equal(comparisons(search(cards, wanted)), 7);
});

test("putting in order: right every time, and as many comparisons as they say", () => {
  const same = (list: number[]) => {
    for (const steps of [insertionSort(list), mergeSort(list)]) {
      let step = steps.next();
      while (!step.done) step = steps.next();
      assert.deepEqual(step.value, arranged(list, "up"));
    }
  };
  for (const n of [2, 3, 5, 12, 13]) for (let game = 1; game < 20; game++) same(deal(game).cards.map((card, i) => (card * 7919 + i) % 101).slice(0, n));
  same([...MASSES]);
  for (const n of [2, 5, 12, 40]) {
    const up = Array.from({ length: n }, (_, i) => i);
    assert.deepEqual([insertion(up), insertion([...up].reverse())], [n - 1, (n * (n - 1)) / 2]);
  }
  assert.deepEqual(list, MASSES.slice(0, 12));
  const steps = [...race(list)], end = steps.at(-1)!;
  assert.deepEqual([end.insertion.count, end.merging.count, steps.length], [insertion(list), merging(list), insertion(list) + 1]);
  for (const { insertion, merging } of steps) for (const { row, now, ends } of [insertion, merging]) {
    assert.deepEqual([...row].sort((a, b) => a - b), arranged(list, "up"));
    assert.ok(now.every((i) => row[i] !== undefined) && (!ends.length || ends.at(-1) === row.length));
  }
});

test("the ceilings: where they hold is what algebra says", () => {
  // c·n² ≥ 3n² + 20n + 100 from the larger root of (c − 3)n² − 20n − 100 on.
  for (const c of [4, 5, 6, 8, 10, 20, 50, 100, 200]) assert.equal(holdsFrom("n2", c), Math.max(1, Math.ceil((20 + Math.sqrt(400 + 400 * (c - 3))) / (2 * (c - 3)) - 1e-9)));
  for (const c of [1, 2, 3]) assert.deepEqual([holdsFrom("n2", c), holdsUntil("n2", c)], [null, 0]);
  for (const c of [1, 50, 100, 200, 500, 1000]) {
    assert.equal(holdsFrom("n", c), null);
    const until = holdsUntil("n", c), inside = (c - 20) ** 2 - 1200;
    assert.equal(until, inside < 0 || c < 20 ? 0 : Math.floor((c - 20 + Math.sqrt(inside)) / 6));
  }
  assert.ok(CEILINGS.n3(8) >= cost(8) && CEILINGS.n3(7) < cost(7) && holdsFrom("n3", 1) === 8);
});

test("a computer's numbers: the sums are the ones of the machine", () => {
  const wrong = { "32": 0, "64": 0 };
  for (let a = 1; a < 10; a++) for (let b = a; b < 10; b++) {
    const double = addTenths(a, b, "64"), single = addTenths(a, b, "32");
    assert.equal(plain(double.sum), a / 10 + b / 10);
    assert.equal(plain(single.sum), Math.fround(Math.fround(a / 10) + Math.fround(b / 10)));
    assert.equal(double.off !== 0, a / 10 + b / 10 !== (a + b) / 10);
    for (const { exact, off } of [double, single]) assert.ok(Math.abs(exact) <= 0.5 && Math.abs(off) <= 1);
    if (double.off) wrong["64"]++;
    if (single.off) wrong["32"]++;
  }
  assert.deepEqual(wrong, { "32": 6, "64": 8 });
  assert.equal(plain(addTenths(1, 2, "16").sum), 0.2998046875);
});

test("the laws and the times: the units, and the law that fits each program best", () => {
  assert.deepEqual([inWords(0), inWords(Math.log10(60)), inWords(Math.log10(86400))].map((time) => "unit" in time && time.unit), ["s", "min", "d"]);
  assert.deepEqual(inWords(POWERS["2n"](1000) - SPEEDS.now), { digits: 285 });
  for (const [name, { law, from, times }] of Object.entries(PROGRAMS)) {
    const miss = (law: Law) => Math.abs(Math.log(growth(law, from, 16 * from) / (times[4] / times[0])));
    assert.deepEqual((["log", "n", "nlog", "n2"] as Law[]).sort((a, b) => miss(a) - miss(b))[0], law, name);
  }
});

/** A lesson's text as the reader finds it: the marks out, the signs plain. */
const textOf = (locale: string, lesson = "quanto-costa-un-algoritmo") => readFileSync(resolve(import.meta.dirname, `../../src/contents/learn/lessons/${lesson}/${locale}.mdx`), "utf-8")
  .replace(/<\/?(Term|Concept|En)[^>]*>/g, "").replace(/\s+/g, " ").replaceAll("’", "'").replaceAll("−", "-");
/** The Italian text has the comma where the English one has the point, and the other way round for the thousands. */
function said(it: string[], en = it): void {
  const italian = (phrase: string) => phrase.replace(/\d[\d.,]*\d/g, (number) => number.replace(/[.,]/g, (mark) => (mark === "." ? "," : ".")));
  for (const [locale, phrases] of [["it", it.map(italian)], ["en", en]] as const) {
    const text = textOf(locale);
    for (const phrase of phrases) assert.ok(text.includes(phrase), `${locale}.mdx does not say "${phrase}"`);
  }
}
/** As the texts write a whole number: the thousands marked from five digits on. */
const big = (value: number) => new Intl.NumberFormat("en", { useGrouping: "min2" as never }).format(value);
const lasting = (law: Law, n: number, speed: keyof typeof SPEEDS = "now") => {
  const time = inWords(POWERS[law](n) - SPEEDS[speed]);
  assert.ok("value" in time);
  return [time.value.toFixed(1), time.unit];
};

test("in the texts: the cards", () => {
  const left = [100];
  while (left.at(-1)! > 1) left.push(Math.floor(left.at(-1)! / 2));
  assert.equal(left.length, looks(100));
  const log = Math.log2(100).toFixed(2), [sixth, seventh] = [64, 128].map((parts) => (100 / parts).toFixed(2));
  said([left.join(", "), `in base 2 è ${log} (6 dimezzamenti lo portano a ${sixth}, il settimo a ${seventh}: ne servono 6 e un pezzo), quindi 6 + 1 = 7`, `un milione di sguardi contro ${looks(1e6)}`], [left.join(", "), `to base 2 is ${log} (6 halvings bring it to ${sixth}, the seventh to ${seventh}: it takes 6 and a bit), so 6 + 1 = 7`, `a million looks against ${looks(1e6)}`]);
});

test("in the texts: how long the laws last", () => {
  assert.deepEqual([lasting("nlog", 1e6), lasting("n2", 1e6), lasting("2n", 60), lasting("2n", 70, "fast")], [["19.9", "ms"], ["16.7", "min"], ["36.5", "y"], ["37.4", "y"]]);
  said(["n log₂ n dura 19.9 ms, n² dura 16.7 minuti", "60 dati per durare 36.5 anni", "È 70, con 37.4 anni"], ["n log₂ n lasts 19.9 ms, n² lasts 16.7 minutes", "60 items are enough to last 36.5 years", "It is 70, with 37.4 years"]);
  // 70 is the first notch over a year with the fast computer, 60 with today's.
  const first = (speed: keyof typeof SPEEDS) => SIZES.find((n) => 10 ** (POWERS["2n"](n) - SPEEDS[speed]) > 365.25 * 86400);
  assert.deepEqual([first("fast"), first("now")], [70, 60]);
});

test("in the texts: the cost and its ceiling", () => {
  for (const n of [10, 100, 1000]) said([`| ${n} | ${[3 * n * n, 20 * n + 100].map(big).join(" | ")} | ${Number(((300 * n * n) / cost(n)).toFixed(1))}% |`]);
  said([`da n = ${holdsFrom("n2", 4)} in poi, con c = 5 da n = ${holdsFrom("n2", 5)}`, `solo fino a n = ${holdsUntil("n", 1000)}`, `con c = 1, da n = ${holdsFrom("n3", 1)}`],
    [`from n = ${holdsFrom("n2", 4)} on, with c = 5 from n = ${holdsFrom("n2", 5)}`, `only up to n = ${holdsUntil("n", 1000)}`, `with c = 1, from n = ${holdsFrom("n3", 1)}`]);
  assert.deepEqual([25 ** 2 - 20 * 25 - 100, 4 * 25 ** 2 - cost(25)], [25, 25]);
  close(Math.log2(10), 3.32, 0.005);
});

test("in the texts: the penguins in order", () => {
  const all = [...MASSES], [up, down] = [arranged(list, "up"), arranged(list, "down")];
  assert.deepEqual([all.length, insertion(up), merging(up), insertion(down)], [342, 11, 24, 66]);
  close(insertion(all) / merging(all), 10, 0.3);
  said([`sono ${insertion(list)} confronti contro ${merging(list)}`, `${big(insertion(all))} contro ${big(merging(all))}`], [`it is ${insertion(list)} comparisons against ${merging(list)}`, `${big(insertion(all))} against ${big(merging(all))}`]);
  const orders = [...Array(12).keys()].reduce((product, i) => product * (i + 1), 1);
  assert.equal(Math.ceil(Math.log2(orders)), 29);
  said([big(orders)]);
  close(1e6 * Math.log2(1e6), 20e6, 1e5);
});

test("in the texts: the bytes", () => {
  assert.deepEqual([1e5 * COLUMNS * 8, distances(1e5, "all") * 8, distances(5e4, "all") * 8], [8e6, 80e9, 20e9]);
  for (const bytes of [distances(5e4, "all") * 4, distances(5e4, "once") * 8]) assert.ok(bytes <= LAPTOP && Math.round(bytes / 1e9) === 10);
  for (const bytes of [distances(1e5, "all") * 4, distances(1e5, "once") * 8]) assert.equal(Math.round(bytes / 1e9), 40);
  said([`${big(1e5)} × ${COLUMNS} × 8 = ${big(8e6)}`, "80 GB", "20 GB", "10 GB"]);
});

test("in the texts: the programs timed, and the five tries of an O(n²) one", () => {
  const grown = (name: keyof typeof PROGRAMS) => PROGRAMS[name].times[4] / PROGRAMS[name].times[0];
  assert.deepEqual([growth("n", 1e4, 16e4).toFixed(0), growth("nlog", 1e4, 16e4).toFixed(1), growth("log", 1000, 16000).toFixed(1), grown("C").toFixed(1)], ["16", "20.8", "1.4", "1.9"]);
  assert.equal(growth("log", READING.from, READING.to).toFixed(0), "2");
  const [read, none] = [READING.list, READING.none].map(([first, last]) => last / first);
  assert.deepEqual([read.toFixed(1), none.toFixed(1)], ["8.8", "2.0"]);
  said([`da ${READING.list.join(" a ")} ns, 8.8 volte`, `da ${READING.none.join(" a ")} ns: 2 volte`, "16 o 20.8 volte", "prevede 1.4 volte il tempo, e noi ne abbiamo misurate 1.9"],
    [`from ${READING.list.join(" to ")} ns, 8.8 times`, `from ${READING.none.join(" to ")} ns: 2 times`, "16 or 20.8 times", "expects 1.4 times the time, and we measured 1.9"]);
  said([`costano ${[1, 2, 4, 8, 16].reduce((sum, times) => sum + times ** 2, 0)} volte la prima`], ["cost 341 times the first"]);
  // The times of the four methods come from the lesson that compares them.
  for (const locale of ["it", "en"]) assert.match(textOf(locale, "quattro-classificatori"), /\| 246 \w+ \|.*\| 60 \w+ \|/);
});
