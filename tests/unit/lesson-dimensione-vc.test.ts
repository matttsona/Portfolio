// The lesson "La dimensione VC": its calculations against other ways of doing them, and the numbers in its two texts
// against the code.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { test } from "node:test";
import { colourings, dimension, examples, mostColourings, points, price, risk } from "../../src/contents/learn/lessons/dimensione-vc/model.ts";
import { allColourings, colour, DIMENSION, EDGE, hull, type Kind, obstacle, type Place, reach, ruleFor } from "../../src/contents/learn/lessons/dimensione-vc/rules.ts";
import {
  best, bestLine, CORNERS, COSTS, costs, HALVES, KNOB, lineAt, NEW, PENGUINS, placesOf, priceOf, RISK, SEEN, SIZES, tossed, TRAINING, trial, VALIDATED, VALIDATION, waveColouring, waveFor,
} from "../../src/contents/learn/lessons/dimensione-vc/samples.ts";
import { crossError, errorShare, learn, lowest } from "../../src/contents/learn/lessons/valutare-un-modello/model.ts";
import { ALL as WEIGHED, rest, SEED, split } from "../../src/contents/learn/lessons/valutare-un-modello/penguins.ts";

const close = (value: number, wanted: number, within: number, what = "") => assert.ok(Math.abs(value - wanted) <= within, `${what} ${value} is not ${wanted} ± ${within}`);
const KINDS = Object.keys(DIMENSION) as Kind[];
/** Pascal's triangle, to check the products of the lesson. */
const choose = (n: number, i: number): number => (i === 0 || i === n ? 1 : i > n ? 0 : choose(n - 1, i - 1) + choose(n - 1, i));
const count = (kind: Kind, places: readonly Place[]) => reach(kind, places).filter(Boolean).length;

/** Points as the demo lets them be: on whole numbers, never two at the same x. Always the same draws. */
let ticket = 1;
const draw = (many: number) => (ticket = (ticket * 48271) % 2147483647) % many;
function somewhere(n: number): Place[] {
  const free = Array.from({ length: 2 * EDGE + 1 }, (_, i) => i - EDGE);
  return Array.from({ length: n }, () => ({ x: free.splice(draw(free.length), 1)[0], y: draw(2 * EDGE + 1) - EDGE }));
}
const DRAWS = Array.from({ length: 60 }, (_, i) => somewhere(2 + (i % 4)));
const LAYOUTS = (["scattered", "row", "diamond"] as const).flatMap((layout) => [1, 2, 3, 4, 5].map((n) => placesOf(layout, n)));

test("a threshold on a line gives n + 1 colourings, and twice n with two ways", () => {
  for (const xs of [points, [1], [3, 4], [1, 5, 10], [1, 2, 3, 8, 9, 10]]) {
    assert.equal([...colourings(xs, ["after"])].at(-1)!.count, xs.length + 1);
    assert.equal([...colourings(xs, ["after", "before"])].at(-1)!.count, 2 * xs.length);
  }
  const rows = [...colourings(points, ["after", "before"])];
  assert.deepEqual([rows[0].threshold, rows[10].threshold, rows.length], [0.5, 10.5, 22]);
  // (The demo's list and the other way of counting agree.)
  const places = points.map((x) => ({ x: x / 2, y: 0 })), found = new Set(rows.map(({ colouring }) => colouring));
  assert.deepEqual(allColourings(5).filter((each) => found.has(each)), allColourings(5).filter((_, i) => reach("either", places)[i]));
});

test("every rule gives the colouring it was asked for, and a line is missing only where none exists", () => {
  for (const places of [...LAYOUTS, ...DRAWS]) for (const kind of KINDS) for (const each of allColourings(places.length)) {
    const rule = ruleFor(kind, places, each);
    if (rule) assert.equal(colour(places, rule.full), each, `${kind} ${each}`);
    // (Another search altogether: the line with the fewest errors, through every pair of points.)
    if (kind === "line" && places.length > 1) assert.equal(rule !== null, bestLine(places, [...each].map(Number)).errors === 0, `${JSON.stringify(places)} ${each}`);
  }
});

test("the dimensions: some points of that number are shattered, never one more; and the table of the lesson", () => {
  for (const kind of KINDS) {
    const d = DIMENSION[kind];
    assert.ok(LAYOUTS.some((places) => places.length === d && count(kind, places) === 2 ** d), kind);
    for (let i = 0; i < 150; i++) assert.ok(count(kind, somewhere(d + 1)) < 2 ** (d + 1), kind);
  }
  const most = (kind: Kind, n: number) => Math.max(...[...LAYOUTS, ...DRAWS].filter(({ length }) => length === n).map((places) => count(kind, places)));
  for (const n of [2, 3, 4, 5]) {
    assert.deepEqual([most("threshold", n), most("either", n), most("interval", n), most("line", n)], [n + 1, 2 * n, (n * (n + 1)) / 2 + 1, n * n - n + 2]);
    assert.equal(most("rectangle", n) === 2 ** n, n <= 4);
    for (const kind of KINDS) assert.ok(most(kind, n) <= mostColourings(n, DIMENSION[kind]));
  }
  assert.deepEqual([count("line", placesOf("row", 3)), count("line", placesOf("scattered", 4)), count("rectangle", placesOf("diamond", 4)), count("interval", placesOf("row", 3))], [6, 14, 16, 7]);
});

/** Whether two segments, or a point and a segment, share a place. */
function meet([a, b]: Place[], [c, d]: Place[]): boolean {
  const turn = (p: Place, q: Place, r: Place) => Math.sign((q.x - p.x) * (r.y - p.y) - (q.y - p.y) * (r.x - p.x));
  const within = (p: Place, q: Place, r: Place) => turn(p, q, r) === 0 && Math.min(p.x, q.x) <= r.x && r.x <= Math.max(p.x, q.x) && Math.min(p.y, q.y) <= r.y && r.y <= Math.max(p.y, q.y);
  return (turn(a, b, c) !== turn(a, b, d) && turn(c, d, a) !== turn(c, d, b)) || within(a, b, c) || within(a, b, d) || within(c, d, a) || within(c, d, b);
}
const sides = (figure: Place[]) => (figure.length === 1 ? [[figure[0], figure[0]]] : figure.slice(1).map((place, i) => [figure[i], place]));
const inside = (figure: Place[], p: Place) => figure.length > 3 && figure.slice(1).every((q, i) => (q.x - figure[i].x) * (p.y - figure[i].y) - (q.y - figure[i].y) * (p.x - figure[i].x) >= 0);

test("where a colouring cannot be done, the reason the demo gives is true", () => {
  let checked = 0;
  for (const places of [...LAYOUTS, ...DRAWS]) for (const kind of KINDS) for (const each of allColourings(places.length)) {
    if (ruleFor(kind, places, each)) continue;
    checked++;
    const what = `${kind} ${each} ${JSON.stringify(places)}`, full = places.filter((_, i) => each[i] === "1"), empty = places.filter((_, i) => each[i] === "0");
    const row = places.map((place, i) => ({ ...place, digit: each[i] })).sort((a, b) => a.x - b.x).map(({ digit }) => digit).join("");
    if (kind === "threshold") assert.match(row, /10/, what);
    if (kind === "either") assert.ok(row.slice(1).split("").filter((digit, i) => digit !== row[i]).length > 1, what);
    if (kind === "interval") assert.match(row, /10+1/, what);
    if (kind === "rectangle") {
      const xs = full.map(({ x }) => x), ys = full.map(({ y }) => y);
      assert.ok(empty.some(({ x, y }) => x >= Math.min(...xs) && x <= Math.max(...xs) && y >= Math.min(...ys) && y <= Math.max(...ys)), what);
    }
    if (kind === "line") {
      const [one, other] = obstacle(kind, places, each);
      assert.deepEqual([one, other], [hull(full), hull(empty)]);
      assert.ok(sides(one).some((a) => sides(other).some((b) => meet(a, b))) || other.some((p) => inside(one, p)) || one.some((p) => inside(other, p)), what);
    }
  }
  assert.ok(checked > 1000);
});

test("by hand: the line reaches all 8 colourings of three points, and 14 of four", () => {
  for (const [n, all] of [[3, 8], [4, 14]]) {
    const found = new Set<string>(), places = CORNERS.slice(0, n);
    // (The knobs of the demo, notch by notch.)
    for (let angle = 0; angle < 360; angle += 5) for (let notch = -15; notch <= 15; notch++) found.add(colour(places, lineAt(angle, notch / 5).full));
    assert.equal(found.size, all);
    if (n === 4) assert.deepEqual(allColourings(4).filter((each) => !found.has(each)), ["0101", "1010"]);
  }
});

test("the wave: one odd number for each colouring, also of more points; but not on 1, 2, 3 and 4", () => {
  assert.deepEqual([...new Set(Array.from({ length: 16 }, (_, i) => waveColouring(2 * i + 1)))].length, 16);
  for (const each of allColourings(4)) assert.equal(waveColouring(waveFor(each)), each);
  const eight = Array.from({ length: 8 }, (_, i) => 2 ** -(i + 1));
  for (const each of allColourings(8)) assert.equal(waveColouring(waveFor(each), eight), each);
  assert.equal(waveFor("1001"), 13);
  for (let k = 0.01; k < 200; k += 0.01) assert.notEqual(waveColouring(k, [1, 2, 3, 4]), "1101");
});

test("Sauer's sum, and the price", () => {
  for (const n of [1, 2, 6, 12]) for (const d of [1, 2, 3, 15]) {
    // (The groups of at most d points, one by one.)
    assert.equal(mostColourings(n, d), allColourings(n).filter((each) => each.replaceAll("0", "").length <= d).length);
  }
  assert.equal(mostColourings(5, 9), 32);
  assert.deepEqual([mostColourings(100, 3), mostColourings(6, 2)], [166_751, 22]);
  // Vapnik and Chervonenkis: 4 · m(2n) · e^(−ε²n/8) is the risk again.
  for (const [n, d] of [[1000, 3], [50_000, 10]]) close(4 * mostColourings(2 * n, d) * Math.exp((-(price(n, d, 0.05) ** 2) * n) / 8), 0.05, 1e-9);
  for (const n of [100, 1000, 10_000]) assert.ok(price(n, 3, 0.05) < price(n, 4, 0.05) && price(2 * n, 3, 0.05) < price(n, 3, 0.05));
  // With a dimension larger than the examples it is beyond 100, however many they are.
  for (const n of [10, 1000, 100_000]) assert.ok(Math.sqrt((8 / n) * (Math.log(4 / 0.05) + 2 * n * Math.LN2)) > 1 && Math.sqrt((8 / n) * n * Math.LN2) > 1);
});

test("the penguins: the same model, groups and errors as in the lesson on validation", () => {
  const { training, validation } = split(SEED);
  assert.deepEqual([TRAINING.map(({ mass }) => mass), VALIDATION.map(({ mass }) => mass)], [training.map(({ x }) => x), validation.map(({ x }) => x)]);
  for (const n of SIZES) {
    const seen = n === 333 ? WEIGHED : training.slice(0, n);
    assert.equal(seen.length, n);
    for (const { m, errors, price: extra, sum } of COSTS.get(n)!) {
      close(errors / n, errorShare(seen, learn(seen, m)), 1e-12);
      // Hoeffding's bound for 2^m rules is the risk again.
      close(2 * 2 ** m * Math.exp(-2 * n * extra ** 2), RISK, 1e-9);
      close(sum, errors / n + extra, 1e-12);
    }
  }
  assert.deepEqual(VALIDATED, KNOB.map((m) => Math.round(66 * errorShare(validation, learn(training, m)))));
});

test("the experiment: no neighbour is ever wrong on what it has seen, and a coin leaves nothing to learn", () => {
  assert.deepEqual([SEEN.length, NEW.length, PENGUINS.length], [100, 233, 333]);
  for (const coins of [2, 3, 4, 5, 6].map((seed) => tossed(seed))) {
    const { seen, fresh } = trial("coin", "neighbour", coins);
    assert.equal(seen, 0);
    close(fresh / 233, 0.5, 0.12);
  }
  // (No line does better than the best: a few thousand others.)
  const { labels, seen } = trial("coin", "line");
  for (let angle = 0; angle < 360; angle += 3) for (let c = -60; c <= 60; c++) assert.ok(SEEN.filter(({ x, y }, i) => Number(lineAt(angle, c).full({ x, y })) !== labels[i]).length >= seen);
});

type Number_ = (value: number, digits?: number) => string;
/** A lesson's text as the reader finds it: the marks out, the signs plain. */
const textOf = (locale: string) => readFileSync(resolve(import.meta.dirname, `../../src/contents/learn/lessons/dimensione-vc/${locale}.mdx`), "utf-8")
  .replace(/<\/?(Term|Concept|En|strong)[^>]*>/g, "").replace(/\s+/g, " ").replaceAll("’", "'").replaceAll("−", "-");
/** The phrases of each text, with its way of writing numbers: 1.234,5 and 1,234.5, and 1234 without a separator. */
function said(it: (n: Number_) => string[], en: (n: Number_) => string[]): void {
  for (const [locale, phrases] of [["it", it], ["en", en]] as const) {
    const text = textOf(locale);
    const written: Number_ = (value, digits = 0) => new Intl.NumberFormat(locale, { minimumFractionDigits: digits, maximumFractionDigits: digits, useGrouping: Math.abs(value) >= 10_000 }).format(value);
    for (const phrase of phrases(written)) assert.ok(text.includes(phrase), `${locale}.mdx does not say "${phrase}"`);
  }
}

test("in the texts: counting", () => {
  const one = [...colourings(points, ["after"])].at(-1)!.count, two = [...colourings(points, ["after", "before"])].at(-1)!.count;
  const interval = count("interval", placesOf("row", 3)), digits = String(2n ** 100n).length, m = mostColourings(100, 3), parts = [2, 3].map((i) => choose(100, i));
  said((n) => [
    "cinque punti a 2, 4, 5, 7 e 9", `le colorazioni sono ${one} su ${2 ** 5}`, `Con due versi sono ${two}, cioè 2n`, `id="interval" kind="number" answer={${interval}}`,
    `la retta dà ${count("line", placesOf("row", 3))} colorazioni su 8`, `ma ti fermi a ${count("line", CORNERS)}`, `id="wave" kind="number" answer={${waveFor("1001")}}`,
    `1 + 100 + ${n(parts[0])} + ${n(parts[1])} = ${n(m)}`, `un numero di ${digits} cifre`, `id="sauer" kind="number" answer={${mostColourings(6, 2)}}`, `scegliere 2 punti fra 6 sono ${choose(6, 2)}`,
  ], (n) => [
    "five points at 2, 4, 5, 7 and 9", `gives ${one} colourings out of ${2 ** 5}`, `Two ways give ${two}, that is 2n`, `id="interval" kind="number" answer={${interval}}`,
    `the line gives ${count("line", placesOf("row", 3))} colourings out of 8`, `but you get stuck at ${count("line", CORNERS)}`, `id="wave" kind="number" answer={${waveFor("1001")}}`,
    `1 + 100 + ${n(parts[0])} + ${n(parts[1])} = ${n(m)}`, `a number with ${digits} digits`, `id="sauer" kind="number" answer={${mostColourings(6, 2)}}`, `${choose(6, 2)} ways of choosing 2 points out of 6`,
  ]);
  for (const locale of ["it", "en"]) for (const row of ["| n + 1 | 1 |", "| 2n | 2 |", "| n(n + 1)/2 + 1 | 2 |", "| n² - n + 2 | 3 |"]) assert.ok(textOf(locale).includes(row), row);
});

test("in the texts: the price", () => {
  /** The first number of examples with which the price is 10 points or less. */
  const enough = (d: number) => { let low = 10, high = 1e6; while (low < high) { const n = Math.floor((low + high) / 2); price(n, d, risk) <= 0.1 ? (high = n) : (low = n + 1); } return low; };
  assert.deepEqual([examples, dimension, risk], [1000, 3, 0.05]);
  const loose = 100 * price(examples, dimension, risk), [one, three, ten] = [1, 3, 10].map(enough);
  assert.ok(price(three - 1, 3, risk) > 0.1 && price(three, 3, risk) <= 0.1);
  said((n) => [`Con ${n(50_000)} esempi il prezzo è ${n(100 * price(50_000, 3, risk), 1)}. Il numero esatto per scendere a 10 è ${n(three)}`, `Con 1000 esempi e dimensione 3 il prezzo è ancora di ${n(loose)} punti percentuali`, `molto alto: ${n(loose)} punti percentuali`, `Per scendere a 10 servono ${n(one)} esempi con dimensione 1, ${n(three)} con 3, ${n(ten)} con 10`],
    (n) => [`With ${n(50_000)} examples the price is ${n(100 * price(50_000, 3, risk), 1)}. The exact number for getting down to 10 is ${n(three)}`, `With 1000 examples and dimension 3 the price is still ${n(loose)} percentage points`, `very high: ${n(loose)} percentage points`, `To get down to 10 you need ${n(one)} examples with dimension 1, ${n(three)} with 3 and ${n(ten)} with 10`]);
});

test("in the texts: the penguins and their intervals", () => {
  const chosen = (n: number, danger = RISK) => KNOB[best(costs(n, danger))], all = COSTS.get(333)!, low = all[best(all)], shared = costs(333, RISK / 8)[best(all)];
  assert.deepEqual([chosen(25), chosen(100), chosen(200), chosen(333), chosen(333, RISK / 8)], [4, 8, 8, 16, 16]);
  assert.equal(KNOB.length, 8);
  close(100 * (shared.price - low.price), 1, 0.05);
  const cross = KNOB.map((m) => crossError(rest, m, 5, SEED)), picked = lowest(KNOB, cross), measured = 100 * Math.min(...cross);
  assert.deepEqual([picked, lowest(KNOB, VALIDATED)], [16, 16]);
  // (The 266 that cross-validation had: the other 67 were for the test.)
  const some = KNOB.map((m) => errorShare(rest, learn(rest, m)) + priceOf(m, rest.length)), [eight, sixteen] = [8, 16].map((m) => 100 * some[KNOB.indexOf(m)]);
  assert.deepEqual([rest.length, lowest(KNOB, some)], [266, 16]);
  said((n) => [`È a ${chosen(25)} intervalli con 25 pinguini, a ${chosen(100)} con 100`, `${low.m}: errore visto ${n(100 * low.seen, 1)}%, prezzo ${n(100 * low.price, 1)} punti, in tutto ${n(100 * low.sum, 1)}`,
    `aveva scelto ${picked}, ma su ${rest.length} pinguini: gli altri ${333 - rest.length} `, `anche questa somma sceglie 16, con ${n(sixteen, 1)} contro i ${n(eight, 1)} di 8`,
    `Con 200 pinguini si ferma a ${chosen(200)} intervalli, mentre la validazione ne sceglieva ${picked}. E con tutti e 333 promette al massimo ${n(100 * low.sum)} errori su 100, ${n(100 * shared.sum)} con la correzione qui sotto. La validazione incrociata ne misurava ${n(measured)}, su ${rest.length} pinguini`, "il prezzo sale di 1 punto"],
  (n) => [`It is at ${chosen(25)} intervals with 25 penguins, at ${chosen(100)} with 100`, `${low.m}: error seen ${n(100 * low.seen, 1)}%, price ${n(100 * low.price, 1)} points, ${n(100 * low.sum, 1)} in all`,
    `had chosen ${picked} too, but on ${rest.length} penguins: the other ${333 - rest.length} `, `this sum chooses 16 as well, with ${n(sixteen, 1)} against ${n(eight, 1)} for 8`,
    `With 200 penguins it stops at ${chosen(200)} intervals, while validation chose ${picked}. And with all 333 it promises at most ${n(100 * low.sum)} errors out of 100, or ${n(100 * shared.sum)} with the correction below. Cross-validation measured ${n(measured)}, on ${rest.length} penguins`, "the price goes up by 1 point"]);
});

test("in the texts: the experiment, the costs and the code in Python", () => {
  const sex = trial("sex", "neighbour"), coin = trial("coin", "neighbour"), line = trial("sex", "line"), blind = trial("coin", "line"), of = (errors: number) => Math.round((100 * errors) / NEW.length);
  assert.deepEqual([sex.seen, coin.seen], [0, 0]);
  /** Cover's count: n points, never too many on one plane, and `measures` measures. */
  const cover = (n: number, measures: number) => 2 * Array.from({ length: measures + 1 }, (_, i) => choose(n - 1, i)).reduce((sum, ways) => sum + ways, 0);
  const rows = 100 ** 2 - 100 + 2, checks = choose(100, 2) * 4 * 100;
  assert.equal(cover(100, 2), rows);
  assert.ok(checks < 2e6 && checks > 1.9e6);
  said((n) => [`sbaglia ${of(sex.fresh)} volte su 100 con il sesso vero e ${of(coin.fresh)} con la moneta`, `non scende sotto ${blind.seen} errori`, `i suoi ${line.seen} errori con il sesso vero`, `Sui nuovi infatti sbaglia ${of(line.fresh)} volte su 100, contro le ${of(blind.fresh)} con la moneta`, `Con 20 punti sono 1.048.576`, `sono ${n(rows)} righe da 100 cifre`, "quasi 2 milioni di controlli"],
    (n) => [`it is wrong ${of(sex.fresh)} times out of 100 with the real sex and ${of(coin.fresh)} with the coin`, `never gets below ${blind.seen} errors`, `its ${line.seen} errors with the real sex`, `on the new ones it is wrong ${of(line.fresh)} times out of 100, against ${of(blind.fresh)} with the coin`, `With 20 points that is 1,048,576`, `it is ${n(rows)} rows of 100 digits`, "almost 2 million checks"]);
  const code = [[3, 2], [4, 2], [10, 2], [4, 3], [5, 3]].map(([n, measures]) => `# ${n} points, ${measures} measures: ${cover(n, measures)} of ${2 ** n}`);
  said(() => code, () => code);
  assert.equal(2 ** 20, 1_048_576);
});
