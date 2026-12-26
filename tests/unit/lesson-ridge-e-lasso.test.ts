// The lesson "Frenare un modello: ridge e lasso": its calculations, and the numbers in its two texts against the code.
// The fits, the validations and the thousand draws were also worked out by a second program, in NumPy and scikit-learn.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { test } from "node:test";
import { absolute, descend, shrink, squared } from "../../src/contents/learn/lessons/ridge-e-lasso/model.ts";
import {
  above, ALL, answers, bottomOf, COLUMN, DRAWS, draw, errorAt, first, FIVE_DAYS, FREE, judge, kept, learn, LEFT, lowest, mean, MONTH, only, PAIR, POWERS, powersOf, priceAt, PULL, ridge, ring, scaled, scalesOf, settle, SIX, SIZE, SOFT, spent, STRENGTHS, TEN, TEN_DAYS, touch, validate,
} from "../../src/contents/learn/lessons/ridge-e-lasso/samples.ts";
// The counts that take too long for a test, made by the script beside them (counts-ridge-e-lasso.ts).
import counts from "./counts-ridge-e-lasso.json" with { type: "json" };

/** A lesson's text as the reader finds it: the marks out, the signs plain. */
const textOf = (locale: string) => readFileSync(resolve(import.meta.dirname, `../../src/contents/learn/lessons/ridge-e-lasso/${locale}.mdx`), "utf-8")
  .replace(/<\/?(Term|Concept)[^>]*>/g, "").replace(/\s+/g, " ").replaceAll("’", "'").replaceAll("−", "-");
const TEXT = { it: textOf("it"), en: textOf("en") };
function said(it: string[], en: string[]): void {
  for (const [locale, phrases] of [["it", it], ["en", en]] as const) for (const phrase of phrases) assert.ok(TEXT[locale].includes(phrase), `${locale}.mdx does not say "${phrase}"`);
}
/** A number as each text writes it: "4,13" and "4.13", four digits together in Italian only. */
const it = (n: number, digits = 2) => new Intl.NumberFormat("it", { minimumFractionDigits: digits, maximumFractionDigits: digits, useGrouping: Math.abs(n) >= 10_000 }).format(n);
const en = (n: number, digits = 2) => new Intl.NumberFormat("en", { minimumFractionDigits: digits, maximumFractionDigits: digits }).format(n);
const near = (value: number, expected: number, tolerance = 0.005) => assert.ok(Math.abs(value - expected) <= tolerance + 1e-9, `${value} is not ${expected}`);
const largest = (w: readonly number[]) => Math.max(...w.map(Math.abs));
const used = (w: readonly number[]) => w.filter(Boolean).length;
function alike(a: number[], b: number[]): number {
  const [one, two] = scaled([a, b], scalesOf([a, b]));
  return mean(one.map((value, i) => value * two[i]));
}

test("the data: 352 days, fourteen columns, 239 of them dry", () => {
  assert.deepEqual([ALL.y.length, ALL.x.length, MONTH.seen.y.length, MONTH.rest.y.length], [352, 14, 30, 322]);
  assert.deepEqual([TEN_DAYS.seen.y.length, TEN_DAYS.rest.y.length], [10, 229]);
  said(["quelli piccoli gli altri 229", "I giorni con 24 ore di servizio sono 352. Ne estraiamo 30 per imparare; gli altri 322"], ["the small ones the other 229", "There are 352 days with 24 hours of service. We draw 30 of them to learn from; the other 322"]);
});

test("one more column: four are best in this draw, nine go through every day", () => {
  const fits = Array.from({ length: POWERS }, (_, i) => learn(first(TEN_DAYS.seen, i + 1), "squares", 0)), rest = fits.map((fit, i) => judge(fit, first(TEN_DAYS.rest, i + 1)));
  assert.equal(rest.indexOf(Math.min(...rest)), 3);
  assert.ok(judge(fits[8], TEN_DAYS.seen) < 1e-6);
  const [four, nine] = [rest[3], rest[8]], weights = [fits[3], fits[8]].map(({ w }) => largest(w));
  said([`Quattro: ${it(four)} mila bici`, `sui nuovi l'errore è ${it(nine, 0)} mila`, `passa da ${it(weights[0], 1)} a ${it(weights[1], 0)}`], [`Four: ${en(four)} thousand bikes`, `on the new ones the error is ${en(nine, 0)} thousand`, `goes from ${en(weights[0], 1)} to ${en(weights[1], 0)}`]);
  // Almost all of that error is on the days outside the ten seen; the weights are huge because the columns are alike.
  const [temperature] = TEN_DAYS.seen.x, misses = answers(fits[8], TEN_DAYS.rest.x).map((value, i) => (value - TEN_DAYS.rest.y[i]) ** 2);
  const outside = misses.filter((_, i) => TEN_DAYS.rest.x[0][i] < Math.min(...temperature) || TEN_DAYS.rest.x[0][i] > Math.max(...temperature));
  assert.ok(mean(outside) * outside.length > 0.99 * mean(misses) * misses.length);
  const last2 = alike(TEN_DAYS.seen.x[7], TEN_DAYS.seen.x[8]);
  said([`dai ${outside.length} giorni più freddi o più caldi`, `l'ottava e la nona potenza hanno correlazione ${it(last2, 3)}`], [`from the ${outside.length} days colder or hotter`, `the eighth and ninth powers have a correlation of ${en(last2, 3)}`]);
  // Over a thousand draws, and over another thousand: three.
  for (const { curve } of counts.all) assert.equal(lowest(curve.degrees.map((row) => row[1])), 2);
  const [, , three] = counts.all[0].curve.degrees, last = counts.all[0].curve.degrees[8];
  said([`è con tre, ${it(three[1])}. Con nove è ${it(last[1], 0)}`], [`comes with three, ${en(three[1])}. With nine it is ${en(last[1], 0)}`]);
});

test("six days and a weight: the sums, and the bottom with each price", () => {
  near(mean(SIX.x), 0, 1e-12);
  near(mean(SIX.y), 0, 1e-12);
  for (const [value, expected] of [[SIZE, 5.2], [PULL, 41.6], [LEFT, 33.2], [bottomOf("squares", 5.2), 4], [errorAt(4), 116.4], [priceAt(4, "squares", 5.2), 83.2], [errorAt(8) + priceAt(8, "squares", 5.2), 366], [errorAt(0), 366], [bottomOf("absolutes", 20.8), 6], [bottomOf("absolutes", 83.2), 0]]) near(value, expected, 1e-9);
  near(errorAt(4) + priceAt(4, "squares", 5.2), 199.6, 1e-9);
  for (let i = 0; i < 8; i++) near(bottomOf("absolutes", 10.4 * i), 8 - i, 1e-9);
  near(bottomOf("squares", 83.2), 0.47);
  // No other weight costs less, tried one by one.
  for (const price of ["squares", "absolutes"] as const) for (const strength of [0, 5.2, 20.8, 83.2, 104]) {
    const cost = (w: number) => errorAt(w) + priceAt(w, price, strength), least = cost(bottomOf(price, strength));
    for (let w = -10; w <= 10; w += 0.01) assert.ok(cost(w) >= least - 1e-9);
  }
  // In degrees: the pull ten times larger, the squares a hundred.
  near((10 * PULL) / (100 * SIZE + 5.2), 0.792, 0.0005);
  near((10 * PULL) / (100 * SIZE + 520), 0.4, 1e-9);
  said(["È w = 4: 116,4 di residui più 83,2 di prezzo, 199,6 in tutto. Restare a 8 costa 366", "Nei sei giorni è 41,6", "Nei sei giorni è 5,2", "un freno di almeno 83,2", "a 83,2 il peso è ancora 0,47", "(41,6 - 10,4) / 5,2 = 6", "416 / (520 + 5,2) è circa 0,792"],
    ["It is w = 4: 116.4 of residuals plus 83.2 of price, 199.6 in all. Staying at 8 costs 366", "For the six days it is 41.6", "For the six days it is 5.2", "a brake of at least 83.2", "at 83.2 the weight is still 0.47", "(41.6 - 10.4) / 5.2 = 6", "416 / (520 + 5.2) is about 0.792"]);
});

test("the exercises with other numbers", () => {
  assert.equal(30 / (10 + 5), 2);
  assert.equal(shrink(-70, 50) / 20, -1);
  assert.equal(shrink(-40, 50), 0);
  for (const locale of ["it", "en"] as const) assert.match(TEXT[locale], /id="brake" kind="number" answer=\{5\}[\s\S]*id="threshold" kind="number" answer=\{-1\}/);
});

test("the same column twice: ridge halves the weight, the lasso does not mind", () => {
  // The two equations of the text: columns with sum of squares 10, pull 40.
  const x = [[1, 3], [1, 3]], y = [4, 12], [a, b] = ridge(x, y, 2);
  near(a, 40 / 22, 1e-9);
  near(b, a, 1e-9);
  assert.equal((40 / 22).toFixed(2), "1.82");
  said(["circa 1,82", "2 e 2 costa 4 + 4 = 8, mentre 4 e 0 costa 16"], ["about 1.82", "into 2 and 2 costs 4 + 4 = 8, while 4 and 0 costs 16"]);
  const cost = (w: number[], strength: number) => y.reduce((sum, value, i) => sum + (value - w[0] * x[0][i] - w[1] * x[1][i]) ** 2, 0) + strength * (Math.abs(w[0]) + Math.abs(w[1]));
  const w = settle(x, y, 10), other = settle(x, y, 10, 0, [0, 1]);
  assert.equal(w[1], 0);
  assert.ok(other[1] > 0);
  near(cost(w, 10), cost(other, 10), 1e-6);
});

test("the knob: a brake on nine columns", () => {
  const at = (strength: number) => learn(TEN_DAYS.seen, "squares", strength), rest = (strength: number) => judge(at(strength), TEN_DAYS.rest);
  assert.deepEqual(SOFT.filter((strength) => rest(strength) < 4.5), [2]);
  said([`Il freno 2 dà ${it(rest(2))}`, `a ${it(largest(at(2).w))}. Con 1 l'errore è ${it(rest(1))}, con 5 è già ${it(rest(5))}. A 100 la linea è quasi piatta fino a 20 gradi, poi sale troppo, e sbaglia di ${it(rest(100))}`],
    [`A brake of 2 gives ${en(rest(2))}`, `to ${en(largest(at(2).w))}. With 1 the error is ${en(rest(1))}, with 5 it is already ${en(rest(5))}. At 100 the line is almost flat up to 20 degrees, then climbs too far, and is off by ${en(rest(100))}`]);
  assert.ok(judge(at(100), TEN_DAYS.seen) > 2 * judge(at(2), TEN_DAYS.seen));
  const height = (degrees: number) => answers(at(100), powersOf(degrees).map((value) => [value]))[0];
  assert.ok(height(20) - height(-15) < 5 && height(35) > 45);
  const alone = SOFT[lowest(validate(TEN_DAYS.seen, "squares", SOFT, TEN))];
  said([`Tenendo da parte un giorno alla volta si sceglie ${alone}.`], [`Keeping one day aside at a time picks ${alone}.`]);
  const { chosen, degrees, honest } = counts.all[0].curve;
  said([`l'errore mediano è ${it(honest[1])}, e ciascuno dei due vince circa metà`], [`the median error is ${en(honest[1])}, and each of the two wins about half`]);
  for (const { curve } of counts.all) assert.ok(curve.brakeWins > 460 && curve.brakeWins < 540);
  said([`L'errore mediano è ${it(chosen[1])}, contro i ${it(degrees[2][1])} di tre colonne`], [`The median error is ${en(chosen[1])}, against ${en(degrees[2][1])} for three columns`]);
  for (const { curve } of counts.all) assert.ok(curve.chosen[1] > curve.degrees[2][1] + 0.4);
});

test("the map: a corner until a limit of 4.5, never on the circle", () => {
  for (let budget = 0.5; budget <= 13; budget += 0.5) {
    const [square, circle] = [touch("absolutes", budget), touch("squares", budget)];
    assert.equal(square[0] > 0 && square[1] === 0, budget <= 4.5, `limit ${budget}`);
    assert.ok(circle[1] < 0);
    for (const [price, w] of [["absolutes", square], ["squares", circle]] as const) {
      assert.ok(spent(w, price) <= budget + 1e-6);
      // Nothing better on the edge.
      for (let i = 0; i < 720; i++) {
        const way = [Math.cos((i * Math.PI) / 360), Math.sin((i * Math.PI) / 360)], far = budget / spent(way, price);
        if (budget <= spent(FREE, price)) assert.ok(above(way.map((v) => v * far)) >= above(w) - 1e-3);
      }
    }
  }
  for (const point of ring(400)) near(above(point), 400, 1e-6);
  // The same weights by paying: the limit is what those weights cost.
  const { x, y } = only(MONTH.seen, PAIR), z = scaled(x, scalesOf(x)), centred = y.map((value) => value - mean(y));
  for (const strength of [5, 40, 150]) {
    ridge(z, centred, strength).forEach((v, j) => near(v, touch("squares", spent(ridge(z, centred, strength), "squares"))[j], 1e-6));
    settle(z, centred, strength).forEach((v, j) => near(v, touch("absolutes", spent(settle(z, centred, strength), "absolutes"))[j], 1e-5));
  }
  assert.ok(spent(FREE, "absolutes") > 12 && spent(FREE, "absolutes") < 12.5);
  said(["un limite fino a 4,5", "Da 5 a 12"], ["a limit of up to 4.5", "From 5 to 12"]);
});

test("the code: coordinate descent goes where the exact sums go", () => {
  assert.deepEqual([shrink(7, 3), shrink(-7, 3), shrink(2, 3), shrink(-3, 3)], [4, -4, 0, 0]);
  assert.deepEqual([absolute, squared], [100, 0]);
  const { x, y } = FIVE_DAYS, end = (a: number, s: number, rounds: number) => [...descend(x, y, a, s, rounds)].at(-1)!.w;
  end(0, 30, 200).forEach((w, j) => near(w, ridge(x, y, 30)[j], 1e-9));
  end(100, 0, 200).forEach((w, j) => near(w, settle(x, y, 100)[j], 1e-6));
  // No step makes the cost go up.
  let before = Infinity;
  for (const { w } of descend(x, y, 100, 30, 20)) {
    const cost = y.reduce((sum, value, i) => sum + (value - w.reduce((all, weight, j) => all + weight * x[j][i], 0)) ** 2, 0) + w.reduce((sum, v) => sum + 100 * Math.abs(v) + 30 * v * v, 0);
    assert.ok(cost <= before + 1e-9);
    before = cost;
  }
  assert.deepEqual(end(450, 0, 3).map(Boolean), [true, false, false, false, false]);
  assert.deepEqual(end(400, 0, 3).map(Boolean), [true, false, false, true, false]);
  assert.equal(used(end(500, 0, 3)), 0);
  assert.equal(used(end(0, 30, 3)), 5);
  assert.ok(largest(end(0, 30, 3)) < largest(end(0, 0, 3)));
  said([`resta la temperatura massima, con ${it(end(450, 0, 3)[0])}. Con 400 torna anche il sole`], [`the highest temperature stays, with ${en(end(450, 0, 3)[0])}. With 400 the sun comes back too`]);
});

test("fourteen columns, thirty days: the brakes chosen, and the errors at the end", () => {
  const { seen, rest } = MONTH, chosen = (["squares", "absolutes"] as const).map((price) => {
    const errors = validate(seen, price), at = lowest(errors);
    return { errors, strength: STRENGTHS[at], fit: learn(seen, price, STRENGTHS[at]) };
  });
  assert.deepEqual(chosen.map(({ strength }) => strength), [5, 10]);
  const [squares, absolutes] = chosen, plain = learn(seen, "squares", 0), warm = [COLUMN.mean], simple = learn(only(seen, warm), "squares", 0);
  assert.deepEqual([used(plain.w), used(squares.fit.w), used(absolutes.fit.w)], [13, 13, 8]);
  assert.ok(ALL.x[COLUMN.holiday].some(Boolean) && MONTH.seen.x[COLUMN.holiday].every((value) => value === 0));
  const [ten, twenty, five] = [absolutes.errors[7], absolutes.errors[8], squares.errors[6]];
  said([`È 10, con ${it(ten)}; a 20 l'errore è quasi uguale, ${it(twenty)}. Restano 8 colonne su 14. Con ridge il migliore è 5, con ${it(five)}`], [`It is 10, with ${en(ten)}; at 20 the error is almost the same, ${en(twenty)}. That leaves 8 columns out of 14. With ridge the best is 5, with ${en(five)}`]);
  const row = (write: typeof it, names: string[], columns: string[]) => [
    `| ${names[0]}<br />1 ${columns[0]} | ${write(judge(simple, only(seen, warm)))} | ${write(judge(simple, only(rest, warm)))} |`,
    ...[plain, squares.fit, absolutes.fit].map((fit, i) => `| ${names[i + 1]}<br />${used(fit.w)} ${columns[1]} | ${write(judge(fit, seen))} | ${write(judge(fit, rest))} |`),
  ];
  said(row(it, ["Temperatura media", "Senza freno", "Ridge, freno 5", "Lasso, freno 10"], ["colonna", "colonne"]), row(en, ["Mean temperature", "No brake", "Ridge, brake 5", "Lasso, brake 10"], ["column", "columns"]));
});

test("a thousand draws, and a thousand more", () => {
  const [one, two] = counts.all.map(({ thirty }) => thirty), names = { it: ["Temperatura media", "Senza freno", "Ridge", "Lasso"], en: ["Mean temperature", "No brake", "Ridge", "Lasso"] };
  const rows = [one.temperature, one.plain, one.ridge, one.lasso];
  said(rows.map((row, i) => `| ${names.it[i]} | ${it(row[1])} | ${it(row[0])} e ${it(row[2])} |`), rows.map((row, i) => `| ${names.en[i]} | ${en(row[1])} | ${en(row[0])} and ${en(row[2])} |`));
  for (const { plainBeatsTemperature, ridgeBeatsPlain, lassoBeatsPlain, ridgeBeatsLasso } of [one, two]) {
    assert.ok(plainBeatsTemperature > 390 && plainBeatsTemperature < 440 && ridgeBeatsPlain > 900 && lassoBeatsPlain > 900 && ridgeBeatsLasso > 540 && ridgeBeatsLasso < 600);
  }
  said(["in circa sei estrazioni su dieci", "in più di nove su dieci", `ridge vince ${one.ridgeBeatsLasso} volte`, `distano di solito ${it(one.apart)}`, `si sposta di ${it(one.draw)}`], ["in about six draws out of ten", "in more than nine out of ten", `ridge wins ${one.ridgeBeatsLasso} times`, `usually ${en(one.apart)} apart`, `moves by ${en(one.draw)}`]);
  // The test's own draws are the script's.
  const { seen, rest } = draw(ALL, 30, 1), strength = STRENGTHS[lowest(validate(seen, "squares"))];
  assert.ok(judge(learn(seen, "squares", strength), rest) > one.ridge[0] - 1);
  const many = counts.more.find(({ days }) => days === 250)!;
  said([`Con 250 giorni, su ${many.draws} estrazioni, le mediane sono ${it(many.plain[1])} senza freno, ${it(many.ridge[1])} con ridge e ${it(many.lasso[1])} con il lasso`], [`With 250 days, over ${many.draws} draws, the medians are ${en(many.plain[1])} without a brake, ${en(many.ridge[1])} with ridge and ${en(many.lasso[1])} with the lasso`]);
});

test("columns alike: the temperatures and the rain", () => {
  const { x } = ALL, warm = alike(x[COLUMN.mean], x[COLUMN.highest]), wet = alike(x[COLUMN.rain], x[COLUMN.hours]);
  said([`correlazione è ${it(warm)} (1`, `che si somigliano meno (${it(wet)})`], [`correlation is ${en(warm)} (1`, `which are less alike (${en(wet)})`]);
  const { rain, twins, temperatures } = counts.all[0], errors = twins.spread.slice(6).map((row) => row[1]);
  said([`tutte e due ${rain.lasso.both} volte, solo le ore ${rain.lasso.second}, solo i millimetri ${rain.lasso.first}, nessuna ${rain.lasso.none}`, `restano insieme ${rain.elastic.both} volte`, `l'errore mediano è ${it(errors[0])} senza freno, ${it(errors[1])} con ridge e ${it(errors[2])} con il lasso`],
    [`both stay ${rain.lasso.both} times, only the hours ${rain.lasso.second}, only the millimetres ${rain.lasso.first}, neither ${rain.lasso.none}`, `stay together ${rain.elastic.both} times`, `the median error is ${en(errors[0])} without a brake, ${en(errors[1])} with ridge and ${en(errors[2])} with the lasso`]);
  said([`solo la massima in ${temperatures.first} estrazioni su 1000`, `il danno quasi sparisce: ${it(twins.spread[9][1])} e ${it(twins.spread[10][1])}.`], [`only the highest in ${temperatures.first} draws out of 1,000`, `the harm almost disappears: ${en(twins.spread[9][1])} and ${en(twins.spread[10][1])}.`]);
  const again = counts.all[1];
  assert.ok(again.temperatures.first > 950 && again.twins.spread[9][1] < again.twins.spread[6][1] + 0.2 && again.twins.spread[10][1] < again.twins.spread[6][1] + 0.2);
  assert.ok(again.rain.lasso.second > again.rain.lasso.both && again.rain.elastic.both > 700 && again.twins.spread[6][1] < again.twins.spread[8][1]);
});

test("twenty draws: which columns the lasso keeps", () => {
  const sets = (rows: boolean[][]) => new Set(rows.map((row) => row.join())).size, always = (rows: boolean[][]) => rows[0].flatMap((_, j) => (rows.every((row) => row[j]) ? [j] : []));
  const [month, half] = [kept(30), kept(200)];
  assert.deepEqual([month.length, sets(month), always(month), sets(half), always(half)], [DRAWS, 20, [], 10, [COLUMN.highest, COLUMN.sun, COLUMN.hours]]);
  assert.equal(Math.round((200 * 200) / ALL.y.length), 114);
  said(["in comune circa 114 giorni", "venti insiemi di colonne diversi, e nessuna colonna c'è sempre. Con 200 giorni gli insiemi sono 10, e tre colonne"], ["share about 114 days", "twenty different sets of columns, and no column is always there. With 200 days the sets are 10, and three columns"]);
  // Fifty more twenties, and pairs of draws with no day in common.
  const [few, many] = counts.batches.map(({ sets }) => [sets[0], sets.at(-1)!]), [small, large] = counts.unlike, once = counts.batches[0].always.filter((n) => n === 1).length;
  assert.deepEqual([counts.batches[0].always.length, small.days, large.days], [50, 30, 176]);
  assert.ok(once > 20 && once < 30 && Math.abs(small.apart - small.free) < 0.3 && large.apart < small.apart - 1);
  said([`in 50 prove, da ${few[0]} a ${few[1]} insiemi con 30 giorni e da ${many[0]} a ${many[1]} con 200`, `diverse su circa ${it(small.apart, 0)} colonne, due da 176 su circa ${it(large.apart, 0)}`], [`in 50 trials, from ${few[0]} to ${few[1]} sets with 30 days and from ${many[0]} to ${many[1]} with 200`, `disagree on average on about ${en(small.apart, 0)} columns, two of 176 on about ${en(large.apart, 0)}`]);
});

test("the costs: the rounds, the numbers read", () => {
  // (Without the holiday, which has nothing to say here and nothing to divide by.)
  const columns = ALL.x.map((_, j) => j).filter((j) => j !== COLUMN.holiday), { x, y } = only(MONTH.seen, columns), z = scaled(x, scalesOf(x)), centred = y.map((value) => value - mean(y)), end = settle(z, centred, 10);
  let rounds = 0;
  for (const { round, j, w } of descend(z, centred, 10, 0, 500)) {
    if (j < columns.length - 1 || w.some((value, k) => Math.abs(value - end[k]) >= 0.01)) continue;
    rounds = round + 1;
    break;
  }
  assert.deepEqual([rounds, 30 * 14], [81, 420]);
  said(["30 × 14 = 420 numeri", "servono 81 giri"], ["30 × 14 = 420 numbers", "it takes 81 rounds"]);
  // One day aside at a time, for the curve.
  assert.equal(validate(TEN_DAYS.seen, "squares", SOFT, TEN).length, SOFT.length);
});
