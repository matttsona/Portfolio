// The lesson "Perché si può imparare dagli esempi": its calculations, and the numbers in its two texts against the code.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { test } from "node:test";
import { between, chances, margin, misled, misleads, n, needed, promise, risk, rules, wrong } from "../../src/contents/learn/lessons/imparare-dagli-esempi/model.ts";
import { atRandom, chosen, crowd, drawn, errors, handfuls, HIDDEN, inARow, isWrong, JARS, lead, PENGUINS, RUNNING, share, THRESHOLDS, TRUE_ERRORS, WINDOW, wrongShare } from "../../src/contents/learn/lessons/imparare-dagli-esempi/samples.ts";

const close = (value: number, wanted: number, within: number, what = "") => assert.ok(Math.abs(value - wanted) <= within, `${what} ${value} is not ${wanted} ± ${within}`);
const count = (all: number, test: (i: number) => boolean) => Array.from({ length: all }, (_, i) => i).filter(test).length;
/** 0.0366 → "3.7". */
const percent = (value: number, digits = 1) => String(Number((100 * value).toFixed(digits)));

test("the exact chances are the binomial ones, and never above the promise", () => {
  // (SciPy 1.18.1: binom.pmf, and the sum of its tails.)
  assert.deepEqual(chances(2, 0.5), [0.25, 0.5, 0.25]);
  close(chances(20, 0.5).slice(18).reduce((a, b) => a + b, 0), 0.00020122528076171875, 1e-15);
  close(misled(100, 0.5, 0.1), 0.0352002, 1e-7);
  close(misled(100, 0.34, 0.1), 0.0260841, 1e-6);
  for (const size of [10, 50, 100, 400]) for (const p of [0.05, 0.3, 0.5, 0.95]) {
    close(chances(size, p).reduce((a, b) => a + b, 0), 1, 1e-9);
    for (const gap of [0.02, 0.1, 0.3]) assert.ok(misled(size, p, gap) <= promise(size, gap, 1), `${size} ${p} ${gap}`);
  }
});

test("the promise, the examples and the margin are one formula", () => {
  for (const M of [1, 64, 1e6]) for (const gap of [0.01, 0.05, 0.2]) for (const delta of [0.01, 0.05]) {
    const enough = needed(gap, M, delta);
    assert.ok(promise(enough, gap, M) <= delta && promise(enough - 1, gap, M) > delta);
    assert.ok(margin(enough, M, delta) <= gap && margin(enough - 1, M, delta) > gap);
  }
});

test("the lemma of the proof: the mean of a factor stays under the exponential of s²/8", () => {
  for (let p = 0.05; p < 1; p += 0.05) for (let s = 0; s <= 8; s += 0.25) assert.ok(p * Math.exp(s * (1 - p)) + (1 - p) * Math.exp(-s * p) <= Math.exp(s ** 2 / 8) * (1 + 1e-12));
});

/** A lesson's text as the reader finds it: the marks out, the signs plain. */
const textOf = (locale: string) => readFileSync(resolve(import.meta.dirname, `../../src/contents/learn/lessons/imparare-dagli-esempi/${locale}.mdx`), "utf-8")
  .replace(/<\/?(Term|Concept|En)[^>]*>/g, "").replace(/\s+/g, " ").replaceAll("’", "'").replaceAll("−", "-");
const TEXTS = { it: textOf("it"), en: textOf("en") };
/** The Italian text has the comma where the English one has the point. */
function said(it: string[], en = it): void {
  for (const [locale, phrases] of [["it", it.map((phrase) => phrase.replace(/(\d)\.(\d)/g, "$1,$2"))], ["en", en]] as const) {
    for (const phrase of phrases) assert.ok(TEXTS[locale].includes(phrase), `${locale}.mdx does not say "${phrase}"`);
  }
}

test("in the texts: the jar", () => {
  const ranges = [10, 100, 1000].map((size) => {
    const all = handfuls(size, "small").map(share);
    return [Math.min(...all), Math.max(...all)].map((value) => percent(value));
  });
  said([`Con 10 palline ciascuna vanno da ${ranges[0][0]}% a ${ranges[0][1]}%`, `con 100 palline vanno da ${ranges[1][0]}% a ${ranges[1][1]}%, con 1000 da ${ranges[2][0]}% a ${ranges[2][1]}%`],
    [`With 10 balls each they go from ${ranges[0][0]}% to ${ranges[0][1]}%`, `with 100 balls they go from ${ranges[1][0]}% to ${ranges[1][1]}%, with 1000 from ${ranges[2][0]}% to ${ranges[2][1]}%`]);
  const furthest = Math.max(...handfuls(1000, "small").map((balls) => Math.abs(share(balls) - HIDDEN)));
  said([`answer={${100 * HIDDEN}} tolerance={2}`, `la più lontana sbaglia di ${percent(furthest)} punti`], [`answer={${100 * HIDDEN}} tolerance={2}`, `the furthest one is off by ${percent(furthest)} points`]);
  // Without putting back, exactly: the chance of each number of full balls, one ball at a time.
  const exact = (jar: number) => {
    let now = [1];
    for (let ball = 0; ball < 100; ball++) {
      const next = Array<number>(ball + 2).fill(0);
      now.forEach((chance, full) => {
        const drawn = (HIDDEN * jar - full) / (jar - ball);
        next[full] += chance * (1 - drawn);
        next[full + 1] += chance * drawn;
      });
      now = next;
    }
    return percent(now.reduce((sum, chance, full) => sum + (misleads(full / 100, HIDDEN, 0.1) ? chance : 0), 0));
  };
  said([`nel ${exact(JARS.small)}% dei casi se il barattolo è piccolo, nel ${exact(JARS.huge)}% se è enorme`], [`${exact(JARS.small)}% of the time if the jar is small, ${exact(JARS.huge)}% if it is enormous`]);
});

test("in the texts: Hoeffding by hand, and the examples needed", () => {
  const [hundred, two, four] = [100, 200, 400].map((size) => promise(size, 0.1, 1)), really = misled(100, 0.5, 0.1);
  close(hundred / really, 7.7, 0.05);
  assert.equal(Math.exp(-2).toFixed(3), "0.135");
  said([`Al massimo il ${percent(hundred, 0)}% dei campioni inganna`, `davvero sono il ${percent(really)}%, quasi otto volte meno`, `Con 200 la promessa scende a ${percent(two)}%, con 400 a ${percent(four, 2)}%`],
    [`At most ${percent(hundred, 0)}% of the samples mislead`, `only ${percent(really)}% really do, almost eight times fewer`, `With 200 the promise drops to ${percent(two)}%, with 400 to ${percent(four, 2)}%`]);
  said([`Con 180 esempi la promessa è ${percent(promise(180, 0.1, 1))}%, con 190 è ${percent(promise(190, 0.1, 1))}%`], [`With 180 examples the promise is ${percent(promise(180, 0.1, 1))}%, with 190 it is ${percent(promise(190, 0.1, 1))}%`]);
  assert.equal(Math.log(40).toFixed(3), "3.689");
  assert.deepEqual([(Math.log(40) / 40).toFixed(3), margin(20, 1, 0.05).toFixed(3)], ["0.092", "0.304"]);
  said(["3.689 / 40 = 0.092, e la radice è 0.304"], ["3.689 / 40 = 0.092, and the root is 0.304"]);
  said([`${(Math.log(40) / 0.005).toFixed(1)}. Servono ${needed(0.05, 1, 0.05)} esempi`], [`${(Math.log(40) / 0.005).toFixed(1)}. You need ${needed(0.05, 1, 0.05)} examples`]);
  const row = (gap: number) => [needed(gap, 1, 0.05), needed(gap, 1, 0.005)];
  assert.deepEqual([row(0.1), row(0.05), row(0.01)], [[185, 300], [738, 1199], [18445, 29958]]);
  for (const text of [TEXTS.it, TEXTS.en]) assert.match(text, /\| 185 (esempi|examples) \| 300 \|.*\| 738 \| 1199 \|.*\| 18[.,]445 \| 29[.,]958 \|/);
  close(Math.log(400) / Math.log(40), 1.62, 0.005);
  assert.equal(needed(0.2, 1, 0.05), 47);
  said(["0.08 = 46.1"]);
});

test("in the texts: the calculator, one rule and a thousand", () => {
  assert.deepEqual([n, wrong, rules, risk], [20, 2, 1, 0.05]);
  const one = between(2, 20, 1, 0.05), many = between(2, 20, 1000, 0.05), large = between(100, 1000, 1, 0.05);
  assert.deepEqual([one.from, many.from], [0, 0]);
  const [narrow, wide] = [1, 1000].map((M) => percent(margin(20, M, 0.05)));
  said([`il margine è ${narrow} punti`, `fra 0% e ${percent(one.to)}%`, `la fascia va da ${percent(large.from)}% a ${percent(large.to)}%`, `(2n): passa da ${narrow} a ${wide} punti, e l'errore vero può arrivare a ${percent(many.to)}%`, `i margini no: ${narrow} punti contro ${wide}`, `al massimo ${percent(one.to)}%. Per la seconda M è 1000, e può arrivare a ${percent(many.to)}%`, `il margine è di ${percent(margin(1000, 1, 0.05))} punti`],
    [`the margin is ${narrow} points`, `between 0% and ${percent(one.to)}%`, `the band goes from ${percent(large.from)}% to ${percent(large.to)}%`, `(2n): it goes from ${narrow} to ${wide} points, and the true error can be as high as ${percent(many.to)}%`, `the margins are not: ${narrow} points against ${wide}`, `at most ${percent(one.to)}%. For the second M is 1000, and it can be as high as ${percent(many.to)}%`, `the margin is ${percent(margin(1000, 1, 0.05))} points`]);
});

test("in the texts: the crowd", () => {
  const { right, again } = crowd(1000, 3), { most, who } = lead(right, 10);
  assert.deepEqual([most, who.length, again.filter(Boolean).length], [10, 1, 47]);
  const nobody = (1023 / 1024) ** 1000;
  said([`¹⁰⁰⁰ = ${percent(nobody, 0)}%. Nel ${percent(1 - nobody, 0)}% delle folle`, "ne indovina 47"], [`¹⁰⁰⁰ = ${percent(nobody, 0)}%. So in ${percent(1 - nobody, 0)}% of crowds`, "they guess 47"]);
  const lucky = chances(20, 0.5).slice(18).reduce((a, b) => a + b, 0);
  said([`in ${percent(1 - (1 - lucky) ** 1000, 0)} folle su 100`], [`in ${percent(1 - (1 - lucky) ** 1000, 0)} crowds out of 100`]);
  // Over many crowds, somebody does it as often as the sum says.
  close(count(2000, (seed) => lead(crowd(1000, seed + 1).right, 10).most === 10) / 2000, 1 - nobody, 0.035);
});

test("in the texts: the price of M rules", () => {
  assert.deepEqual([1, 1000, 1e6, 1e4, 1e5].map((M) => needed(0.05, M, 0.05)), [738, 2120, 3501, 2580, 3041]);
  close(Math.log(10) / 0.005, 460, 1);
  said(["per una regola servono 738 esempi, per 1000 ne servono 2120, per un milione 3501", "servono 2580 esempi", "ne servono 3041: 41 di troppo"], ["one rule needs 738 examples, 1000 rules need 2120, a million need 3501", "you need 2580 examples", "you need 3041: 41 too many"]);
  // The exact limit of the exercise, and half the distance for the best rule in the race.
  const limit = Math.floor((0.05 / 2) * Math.exp(2 * 3000 * 0.05 ** 2));
  assert.deepEqual([limit, needed(0.05, limit, 0.05), needed(0.05, limit + 1, 0.05), needed(0.025, 1000, 0.05)], [81725, 3000, 3001, 8478]);
  for (const [text, exact] of [[TEXTS.it, "Il limite esatto è 81.725 regole"], [TEXTS.en, "The exact limit is 81,725 rules"]]) assert.ok(text.includes(exact));
  said(["servono 8478 esempi, non 2120"], ["you need 8478 examples, not 2120"]);
  // The networks of a million weights, 32 bits each: ln M, the examples, the margin.
  const lnM = 32e6 * Math.log(2);
  close(lnM / 1e6, 22, 0.2);
  close((lnM + Math.log(40)) / 0.005 / 1e9, 4.4, 0.05);
  assert.equal(Math.round(100 * Math.sqrt((lnM + Math.log(40)) / 2e6)), 333);
  // The new ImageNet test: 10,000 photos.
  close(100 * margin(10_000, 1, 0.05), 1.36, 0.005);
});

test("in the texts: ten samples and three rules, crosses and columns", () => {
  for (const text of [TEXTS.it, TEXTS.en]) {
    const rows = [...text.matchAll(/\| (?:Regola|Rule) [ABC] \|((?: ×? ?\|){10})/g)].map(([, cells]) => cells.split("|").slice(0, 10).map((cell) => cell.includes("×")));
    assert.deepEqual(rows.map((row) => row.filter(Boolean).length), [2, 3, 2]);
    assert.deepEqual(rows[0].flatMap((_, i) => (rows.some((row) => row[i]) ? [i + 1] : [])), [1, 2, 3, 4, 9]);
  }
});

test("in the texts: the penguins, 1000 draws for each size", () => {
  assert.deepEqual([PENGUINS.length, THRESHOLDS.length, THRESHOLDS[0], THRESHOLDS.at(-1)], [274, 64, 170, 233]);
  const table = [10, 100, 1000].map((size) => {
    const promised = margin(size, 64, 0.05);
    const draws = Array.from({ length: 1000 }, (_, i) => {
      const seen = errors(drawn(size, i + 1)), { best, worst } = chosen(seen);
      return { worst, gap: TRUE_ERRORS[best] - seen[best] };
    });
    const worst = draws.map((draw) => draw.worst).sort((a, b) => a - b)[949];
    // Loose by about one and a half: more than twice the examples.
    close(promised / worst, 1.57, 0.05);
    assert.ok((promised / worst) ** 2 > 2);
    return [size, 100 * promised, 100 * worst, (100 * draws.reduce((sum, { gap }) => sum + gap, 0)) / 1000, draws.filter((draw) => draw.worst > promised).length].map((value, i) => (i && i < 4 ? value.toFixed(1) : String(value)));
  });
  said([table[0], table[1], table[2]].map(([size, promised, worst, gap, broken], i) => `| ${size} | ${promised}${i ? "" : " punti"} | fino a ${worst} | ${gap} | ${broken} |`),
    [table[0], table[1], table[2]].map(([size, promised, worst, gap, broken], i) => `| ${size} | ${promised}${i ? "" : " points"} | up to ${worst} | ${gap} | ${broken} |`));
  assert.equal(PENGUINS.filter(({ flipper }) => flipper === 205).length, 1);
  // The draws of the exercise, and the sixth.
  const fooled = (draw: number) => {
    const seen = errors(drawn(10, draw)), { best } = chosen(seen);
    return seen[best] === 0 && TRUE_ERRORS[best] > 0.1;
  };
  assert.equal(count(20, (i) => fooled(i + 1)), 7);
  const { best } = chosen(errors(drawn(10, 6)));
  assert.equal(THRESHOLDS[best], 191);
  said([`${percent(TRUE_ERRORS[best])}% su tutti`], [`${percent(TRUE_ERRORS[best])}% on all of them`]);
  // One island only: nothing wrong in the sample, and the promise broken.
  const island = errors(drawn(1000, 1, "Torgersen")), choice = chosen(island), promised = margin(1000, 64, 0.05);
  assert.equal(island[choice.best], 0);
  assert.ok(TRUE_ERRORS[choice.best] > promised);
  said([`il suo errore vero è ${percent(TRUE_ERRORS[choice.best])}%, e la promessa era di ${percent(promised)} punti`], [`its true error is ${percent(TRUE_ERRORS[choice.best])}%, and the promise was ${percent(promised)} points`]);
});

test("in the texts: thirty days in a row, and by lot", () => {
  const all = wrongShare(RUNNING), gap = margin(WINDOW, 1, 0.05), out = (days: number[]) => misleads(wrongShare(days), all, gap);
  assert.deepEqual([RUNNING.length, RUNNING.filter(isWrong).length, percent(all, 0), 365 - RUNNING.length], [352, 117, "33", 13]);
  const rows = RUNNING.length - WINDOW + 1, outside = count(rows, (first) => out(inARow(first)));
  assert.equal(count(1000, (i) => out(atRandom(i + 1))), 0);
  for (let i = 1; i <= 20; i++) assert.equal(new Set(atRandom(i)).size, WINDOW);
  said([`il margine è di ${percent(gap)} punti`, `Dei ${rows} gruppi di giorni di fila ne escono ${outside}, due su tre`], [`the margin is ${percent(gap)} points`, `Out of the ${rows} groups of days in a row ${outside} do, two in three`]);
  close(outside / rows, 2 / 3, 0.01);
  // How many days by lot are off, on average, as much as thirty in a row: one and a half. And it is the season: the tie
  // between a day and the next one almost goes away once each month's mean is taken out.
  const spread = Array.from({ length: rows }, (_, first) => (wrongShare(inARow(first)) - all) ** 2).reduce((a, b) => a + b, 0) / rows;
  close((all * (1 - all)) / spread, 1.5, 0.05);
  const month = (day: number) => new Date(Date.UTC(2017, 11, 1 + day)).getUTCMonth(), next = RUNNING.filter((day) => RUNNING.includes(day + 1));
  const tie = (value: (day: number) => number) => {
    const [a, b] = [next.map(value), next.map((day) => value(day + 1))], mean = (all: number[]) => all.reduce((x, y) => x + y, 0) / all.length;
    const [u, v] = [a, b].map((all) => all.map((x) => x - mean(all)));
    return u.reduce((sum, x, i) => sum + x * v[i], 0) / Math.sqrt(u.reduce((sum, x) => sum + x * x, 0) * v.reduce((sum, x) => sum + x * x, 0));
  };
  const usual = Array.from({ length: 12 }, (_, i) => wrongShare(RUNNING.filter((day) => month(day) === i)));
  close(tie((day) => Number(isWrong(day))), 0.76, 0.01);
  close(tie((day) => Number(isWrong(day)) - usual[month(day)]), 0.13, 0.01);
  said(["dicono quanto uno o due presi a sorte"], ["say as much as one or two taken by lot"]);
  // From 22 May to 20 June: days 172 to 201 of the year that starts on 1 December.
  const spring = inARow(RUNNING.indexOf(172));
  assert.deepEqual([spring[0], spring.at(-1), wrongShare(spring)], [172, 201, 0]);
  // From December to February, 90 days, always wrong.
  assert.ok(RUNNING.filter((day) => day < 90).every(isWrong));
});
