// tests/unit/lesson-valutare.test.ts
// The lesson "Valutare un modello": its algorithm against another way of doing the same sums, its data against what
// is known of the source, and the numbers in its two texts against the code.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { test } from "node:test";
import { crossError, crossValidate, errorShare, intervalOf, learn, lowest, majority, mean, shuffle, type Penguin } from "../../src/contents/learn/lessons/valutare-un-modello/model.ts";
import { ALL, deal, few, KNOB, next, rest, SEED, split, test as aside } from "../../src/contents/learn/lessons/valutare-un-modello/penguins.ts";

const folder = resolve(import.meta.dirname, "../../src/contents/learn/lessons/valutare-un-modello");
const { training, validation } = split(SEED);
const wrong = (judged: Penguin[], seen: Penguin[], m: number) => Math.round(errorShare(judged, learn(seen, m)) * judged.length);
const share = (n: number, all: number) => ((100 * n) / all).toFixed(1);

/**
 * The same errors counted from a table: females and males between each pair of edges, 4000 / m g apart, starting from
 * `from`; no interval number, no list of answers, only how many are on the losing side.
 */
function byTable(judged: Penguin[], seen: Penguin[], m: number, from = 2500): number {
  const count = (group: Penguin[], y: number, low: number, high: number) => group.filter((p) => p.y === y && p.x >= low && p.x < high).length;
  const all = [0, 1].map((y) => count(seen, y, 0, Infinity)), usual = all[1] > all[0] ? 1 : 0;
  let errors = 0;
  for (let low = from; low < from + 4000; low += 4000 / m) {
    const high = low + 4000 / m, [females, males] = [0, 1].map((y) => count(seen, y, low, high));
    const answer = males > females ? 1 : males < females ? 0 : usual;
    errors += count(judged, 1 - answer, low, high);
  }
  return errors;
}

test("an interval holds its left edge and not its right one", () => {
  assert.deepEqual([2500, 2999, 3000, 6499].map((x) => intervalOf(x, 8)), [0, 0, 1, 7]);
  assert.equal(intervalOf(4200, 16), 6);
  assert.ok(ALL.every(({ x }) => x >= 2500 && x < 6500));
});

test("the majority, and what decides a draw", () => {
  const group = (sexes: string) => [...sexes].map((sex) => ({ x: 3000, y: Number(sex === "M") }));
  assert.deepEqual([majority(group("MMF"), 0), majority(group("MFF"), 1), majority(group("MF"), 0), majority(group("MF"), 1), majority([], 1)], [1, 0, 0, 1, 1]);
  // An empty interval answers like them all.
  assert.deepEqual(learn([{ x: 2600, y: 0 }, { x: 6400, y: 1 }, { x: 6450, y: 1 }], 4), [0, 1, 1, 1]);
});

test("the errors are those of the table, at every notch and on 20 draws", () => {
  for (let seed = 1; seed <= 20; seed++) {
    const { training, validation } = split(seed);
    for (const m of KNOB) {
      assert.equal(wrong(training, training, m), byTable(training, training, m));
      assert.equal(wrong(validation, training, m), byTable(validation, training, m));
    }
  }
});

test("in the rounds every penguin judges once, and never a model that has seen it", () => {
  for (const k of [2, 5, 10]) {
    const rounds = [...crossValidate(rest, 16, k, 3)];
    assert.equal(rounds.length, k);
    const judges = rounds.flatMap(({ judged }) => judged);
    assert.equal(new Set(judges).size, rest.length);
    assert.equal(judges.length, rest.length);
    for (const { judged, answers, error } of rounds) {
      const others = rest.filter((p) => !judged.includes(p));
      assert.deepEqual(answers, learn(others, 16));
      assert.equal(Math.round(error * judged.length), byTable(judged, others, 16));
    }
  }
});

test("the draw: the same seed, the same order; nobody is lost; the generator is minstd_rand", () => {
  assert.deepEqual(shuffle(ALL, 5), shuffle(ALL, 5));
  assert.notDeepEqual(shuffle(ALL, 5), shuffle(ALL, 6));
  assert.equal(new Set(shuffle(ALL, 5)).size, ALL.length);
  // Three penguins, by hand: from ticket 1, times 48271 each time, modulo 2147483647.
  const line = shuffle([1, 2, 3].map((x) => ({ x, y: 0 })), 1).map(({ x }) => x);
  const tickets = [48271, 48271 ** 2 % 2147483647, Number((48271n ** 3n) % 2147483647n)];
  assert.deepEqual(line, [1, 2, 3].sort((a, b) => tickets[a - 1] - tickets[b - 1]));
});

test("the data: the counts of the source, and the three groups", () => {
  assert.equal(ALL.length, 333);
  assert.deepEqual(["A", "C", "G"].map((species) => ALL.filter((p) => p.species === species).length), [146, 68, 119]);
  assert.deepEqual([aside.length, validation.length, training.length], [67, 66, 200]);
  assert.equal(new Set([...aside, ...validation, ...training]).size, 333);
  assert.deepEqual([...few, ...next].filter((p) => !training.some((q) => q.x === p.x && q.y === p.y)), []);
});

// ---- The numbers in the texts ----

/** The text as it is read: plain spaces, plain apostrophes. */
const textOf = (locale: "it" | "en") => readFileSync(resolve(folder, `${locale}.mdx`), "utf-8").replace(/\r\n/g, "\n").replaceAll("\u00a0", " ").replaceAll("’", "'");
/** Written once, with the decimal point; the Italian text has the comma. */
const said = (it: string[], en: string[]) => {
  for (const [locale, phrases] of [["it", it.map((phrase) => phrase.replace(/(\d)\.(\d)/g, "$1,$2"))], ["en", en]] as const) {
    const text = textOf(locale);
    for (const phrase of phrases) assert.ok(text.includes(phrase), `${locale}.mdx does not say "${phrase}"`);
  }
};

/** The rule made by hand, as the demo has it. */
function hand(few: Penguin[], cuts: number[], judged: Penguin[]): number {
  const edges = [0, ...cuts, Infinity];
  return edges.slice(1).reduce((errors, high, i) => {
    const inside = (p: Penguin) => p.x >= edges[i] && p.x < high, answer = majority(few.filter(inside), 0);
    return errors + judged.filter((p) => inside(p) && p.y !== answer).length;
  }, 0);
}
const between = (few: Penguin[]) => few.slice(1).map((p, i) => (few[i].x + p.x) / 2);

test("the texts: by hand", () => {
  const five = between(few).filter((_, i) => few[i].y !== few[i + 1].y);
  assert.deepEqual([few.length, few.filter((p) => p.y).length, next.length], [12, 6, 40]);
  assert.deepEqual([hand(few, five, few), hand(few, five, next), hand(few, [3625], few), hand(few, [3625], next)], [0, 10, 2, 4]);
  // Fewer cuts leave a female and a male side by side in the same piece.
  assert.equal(five.length, 5);
  const like = ALL.filter((p) => p.species === "A" && p.x >= five[0] && p.x < five[1]);
  assert.deepEqual([like.length, like.filter((p) => p.y).map((p) => p.x)], [21, [3325]]);
  said(
    [`Servono almeno 5 tagli: ${five.slice(0, 4).join(", ")} e ${five[4]} g`, "| Cinque tagli | 0 errori | 10 errori |", "| Un taglio, a 3625 g | 2 errori | 4 errori |", "fra i 21 Adelia dello studio che pesano da 3200 a 3412,5 g lui è l'unico maschio"],
    [`It takes at least 5 cuts: ${five.slice(0, 4).join(", ")} and ${five[4]} g`, "| Five cuts | 0 errors | 10 errors |", "| One cut, at 3625 g | 2 errors | 4 errors |", "of the 21 Adélies in the study that weigh from 3200 to 3412.5 g, he is the only male"],
  );
});

test("the texts: learning, and the two curves", () => {
  const females = ALL.filter((p) => !p.y).length;
  said([`${females} femmine e ${333 - females} maschi`], [`${females} females and ${333 - females} males`]);
  const seen = KNOB.map((m) => wrong(training, training, m)), fresh = KNOB.map((m) => wrong(validation, training, m));
  assert.deepEqual(seen, [98, 94, 62, 48, 45, 42, 39, 37]);
  assert.deepEqual(fresh, [35, 24, 19, 18, 9, 18, 13, 16]);
  const inside = (b: number, m: number) => training.filter((p) => intervalOf(p.x, m) === b);
  assert.deepEqual([0, 1].map((y) => inside(5, 8).filter((p) => p.y === y).length), [5, 19]);
  const crowd = KNOB.at(-1)!, sizes = Array.from({ length: crowd }, (_, b) => inside(b, crowd).length);
  const lone = sizes.filter((n) => n === 1 || n === 2).length, empty = sizes.filter((n) => n === 0).length;
  // Females, males, females, males: the text says it of the drawing.
  assert.equal(learn(training, 8).join(""), "00110111");
  const by = (species: string, y: number) => mean(ALL.filter((p) => p.species === species && p.y === y).map((p) => p.x));
  assert.ok(by("G", 0) > by("A", 1) && by("G", 0) > by("C", 1));
  said(
    [`sbaglia ${seen[3]} dei 200 pinguini con cui ha imparato, il 24%`, `dal 49% con un intervallo al ${share(seen[7], 200)}% con 128`, `fino a 16 intervalli, al ${share(fresh[4], 66)}%`, `fino al ${share(fresh[7], 66)}%`, `In ${lone} di loro cadono uno o due pinguini`, `in ${empty} non cade nessuno`, `l'errore di validazione, ${share(fresh[4], 66)}%, è più basso di quello di addestramento, ${share(seen[4], 200)}%`, `L'errore di addestramento dice ${share(seen[4], 200)}%`, `Una divisione sola dice ${share(fresh[4], 66)}%`],
    [`is wrong on ${seen[3]} of the 200 penguins it learned from, or 24%`, `from 49% with one interval to ${share(seen[7], 200)}% with 128`, `until 16 intervals, to ${share(fresh[4], 66)}%`, `with ups and downs to ${share(fresh[7], 66)}%`, `In ${lone} of them there are one or two penguins`, `in ${empty} there are none`, `the validation error, ${share(fresh[4], 66)}%, is lower than the training error, ${share(seen[4], 200)}%`, `The training error says ${share(seen[4], 200)}%`, `A single split says ${share(fresh[4], 66)}%`],
  );
});

test("the texts: ten draws, and the rounds", () => {
  const seeds = Array.from({ length: 10 }, (_, i) => i + 1);
  const draws = seeds.map((seed) => KNOB.map((m) => wrong(split(seed).validation, split(seed).training, m)));
  const at16 = draws.map((errors) => errors[4]);
  assert.deepEqual([Math.min(...at16), Math.max(...at16), at16[0]], [9, 19, 9]);
  assert.equal(at16.filter((n) => n === 9).length, 1);
  assert.equal(draws.filter((errors) => lowest(KNOB, errors) === 16).length, 8);
  const rounds = [...crossValidate(rest, 16, 5, SEED)].map(({ error }) => 100 * error);
  const means = KNOB.map((m) => 100 * crossError(rest, m, 5, SEED)), bySeed = seeds.map((seed) => 100 * crossError(rest, 16, 5, seed));
  assert.equal(lowest(KNOB, means), 16);
  const wide = [...crossValidate(rest, 128, 5, SEED)].map(({ error }) => 100 * error);
  const [r1, r2, r3, r4, r5] = rounds.map((r) => r.toFixed(1)), at = (m: number) => means[KNOB.indexOf(m)].toFixed(1);
  const low = Math.min(...bySeed).toFixed(1), high = Math.max(...bySeed).toFixed(1);
  assert.deepEqual(seeds.filter((seed) => bySeed[seed - 1] >= 22), [2, 5]);
  const more = [5, 10, rest.length].map((k) => (100 * crossError(rest, 16, k, SEED)).toFixed(1));
  assert.equal(crossError(rest, 1, rest.length, SEED), 1);
  assert.deepEqual([0, 1].map((y) => rest.filter((p) => p.y === y).length), [133, 133]);
  said(
    [`da 9 a 19 su 66: dal 13.6% al 28.8%`, "in otto sorteggi su dieci", `i cinque errori sono ${r1}%, ${r2}%, ${r3}%, ${r4}% e ${r5}%. La media è ${at(16)}%`, `dal ${r3}% al ${r4}%`, `Con 8 intervalli la media è ${at(8)}%, con 32 è ${at(32)}%`, `un giro va al ${Math.min(...wide).toFixed(1)}% e un altro al ${Math.max(...wide).toFixed(1)}%`, `va dal ${low}% al ${high}%`, `danno ${more[0]}% e ${more[1]}%`, `Il risultato è ${more[2]}%`, `2, con il ${bySeed[1].toFixed(1)}%, e 5, con il ${bySeed[4].toFixed(1)}%`, `I cinque giri dicono ${at(16)}%`, `(${rounds.map((r) => (r / 100).toFixed(3)).join(" + ")}) / 5 = ${(means[4] / 100).toFixed(3)}`],
    [`Five rounds say ${at(16)}%`, `from 9 to 19 out of 66: from 13.6% to 28.8%`, "in eight draws out of ten", `the five errors are ${r1}%, ${r2}%, ${r3}%, ${r4}% and ${r5}%. Their mean is ${at(16)}%`, `from ${r3}% to ${r4}%`, `With 8 intervals the mean is ${at(8)}%, with 32 it is ${at(32)}%`, `one round is at ${Math.min(...wide).toFixed(1)}% and another at ${Math.max(...wide).toFixed(1)}%`, `goes from ${low}% to ${high}%`, `they give ${more[0]}% and ${more[1]}%`, `The result is ${more[2]}%`, `2, with ${bySeed[1].toFixed(1)}%, and 5, with ${bySeed[4].toFixed(1)}%`, `(${rounds.map((r) => (r / 100).toFixed(3)).join(" + ")}) / 5 = ${(means[4] / 100).toFixed(3)}`],
  );
  // The wrong line of the exercise: learning from the judges too.
  const mixed = shuffle(rest, SEED), spoilt = mean([0, 1, 2, 3, 4].map((j) => errorShare(mixed.filter((_, i) => i % 5 === j), learn(mixed, 128))));
  said([`la media vera è ${at(128)}%; con questa riga sembrerebbe ${(100 * spoilt).toFixed(1)}%`], [`the true mean is ${at(128)}%; with this line it would look like ${(100 * spoilt).toFixed(1)}%`]);
});

test("the texts: the test, opened once, and the baseline", () => {
  const answers = learn(rest, 16), errors = wrong(aside, rest, 16), base = wrong(aside, rest, 1);
  assert.equal(errors, byTable(aside, rest, 16));
  // Female up to 3750 g, male to 4500, female to 5000, male beyond.
  assert.deepEqual(answers, Array.from({ length: 16 }, (_, b) => Number((b >= 5 && b < 8) || b >= 10)));
  assert.deepEqual([5, 8, 10].map((b) => 2500 + b * 250), [3750, 4500, 5000]);
  assert.equal(majority(rest, 0), 0);
  said(
    [`sbaglia ${errors} pinguini su 67, il ${share(errors, 67)}%`, `Sbaglia ${base} volte su 67, il ${share(base, 67)}%`, "femmina fino a 3750 g, maschio da lì a 4500, femmina fino a 5000, maschio oltre", `il test ha detto ${share(errors, 67)}%`],
    [`gets ${errors} penguins out of 67 wrong, or ${share(errors, 67)}%`, `It is wrong ${base} times out of 67, or ${share(base, 67)}%`, "female up to 3750 g, male from there to 4500, female up to 5000, male beyond", `the test said ${share(errors, 67)}%`],
  );
});

test("the texts: everything done again 1000 times", () => {
  const seeds = Array.from({ length: 1000 }, (_, i) => i + 1);
  const runs = seeds.map((seed) => {
    const { test, rest } = deal(seed), onTest = KNOB.map((m) => errorShare(test, learn(rest, m)));
    const chosen = lowest(KNOB, KNOB.map((m) => crossError(rest, m, 5, seed)));
    const { training, validation } = split(seed, rest), once = KNOB.map((m) => errorShare(validation, learn(training, m)));
    return { chosen, final: onTest[KNOB.indexOf(chosen)], cheat: Math.min(...onTest), promised: Math.min(...once), kept: onTest[KNOB.indexOf(lowest(KNOB, once))] };
  });
  const average = (key: "final" | "cheat" | "promised" | "kept") => (100 * mean(runs.map((run) => run[key]))).toFixed(1);
  const chosen = runs.filter((run) => run.chosen === 16).length;
  assert.ok(runs.filter(({ final }) => final >= 0.145 && final < 0.315).length > 900);
  said(
    [`in media del ${average("promised")}%`, `sbagliato in media il ${average("kept")}%`, `scende dal ${average("final")}% al ${average("cheat")}%`, `è stata 16 in ${chosen} casi`],
    [`was ${average("promised")}% on average`, `were wrong ${average("kept")}% of the time on average`, `goes from ${average("final")}% down to ${average("cheat")}%`, `was 16 in ${chosen} cases`],
  );
  // The intervals starting somewhere else: the same steps, through the table.
  const from = (start: number) => {
    const final = seeds.map((seed) => {
      const { test, rest } = deal(seed), mixed = shuffle(rest, seed);
      const errors = KNOB.map((m) => mean([0, 1, 2, 3, 4].map((j) => {
        const judged = mixed.filter((_, i) => i % 5 === j);
        return byCounts(judged, mixed.filter((_, i) => i % 5 !== j), m, start) / judged.length;
      })));
      return byCounts(test, rest, lowest(KNOB, errors), start) / test.length;
    });
    return (100 * mean(final)).toFixed(1);
  };
  assert.equal(from(2500), average("final"));
  said([`partendo da 2400 g è il ${from(2400)}%, da 2600 g il ${from(2600)}%`], [`starting from 2400 g it is ${from(2400)}%, from 2600 g ${from(2600)}%`]);
});
test("the texts: costs and limits", () => {
  const seeds = Array.from({ length: 10 }, (_, i) => i + 1), k = 5, positions = KNOB.length, n = rest.length;
  const range = (errors: number[]) => [Math.min(...errors), Math.max(...errors)].map((error) => `${(100 * error).toFixed(1)}%`);
  const rounds = range(seeds.map((seed) => crossError(rest, 16, k, seed))), once = range(seeds.map((seed) => errorShare(split(seed).validation, learn(split(seed).training, 16))));
  // 5 cases out of 1000 dealt into 5 groups of 200: only when each group gets one is none left without.
  let one = 1;
  for (let i = 0; i < 5; i++) one *= ((5 - i) * 200) / (1000 - i);
  const without = Math.round(100 * (1 - one));
  said(
    [`Qui ${k} × ${positions} = ${k * positions}, più quello finale su tutti i ${n} pinguini. Con un pinguino per giro sarebbero ${n} × ${positions} = ${n * positions}`, `Sono ${k * positions} numeri, oltre ai ${n} pinguini`, `la stima va dal ${rounds[0]} al ${rounds[1]}, quella di una divisione sola dal ${once[0]} al ${once[1]}`, `se un apprendimento dura un'ora, ${k * positions} durano quasi due giorni`, `almeno uno resta senza malati ${without} volte su 100`],
    [`Here ${k} × ${positions} = ${k * positions}, plus the final one on all ${n} penguins. With one penguin per round there would be ${n} × ${positions} = ${n * positions}`, `That is ${k * positions} numbers, on top of the ${n} penguins`, `the estimate goes from ${rounds[0]} to ${rounds[1]}, that of a single split from ${once[0]} to ${once[1]}`, `if one training takes an hour, ${k * positions} take nearly two days`, `with nobody ill ${without} times out of 100`],
  );
});
/** byTable in one pass: a thousand repeats are many. */
function byCounts(judged: Penguin[], seen: Penguin[], m: number, from: number): number {
  const at = (p: Penguin) => Math.floor(((p.x - from) * m) / 4000), lead = new Array(m).fill(0);
  let all = 0;
  for (const p of seen) (lead[at(p)] += p.y ? 1 : -1), (all += p.y ? 1 : -1);
  return judged.filter((p) => ((lead[at(p)] || all) > 0 ? 1 : 0) !== p.y).length;
}

test("the texts: the trial by hand, 1000 times", () => {
  const tally = { worse: 0, same: 0, better: 0 }, all: number[] = [], one: number[] = [];
  for (let seed = 1; seed <= 1000; seed++) {
    const few: Penguin[] = [], next: Penguin[] = [], left = [6, 6];
    for (const p of split(seed, deal(seed).rest).training.filter((p) => p.species === "A")) {
      if (left[p.y] && !few.some((q) => q.x === p.x)) few.push(p), left[p.y]--;
      else if (next.length < 40) next.push(p);
    }
    few.sort((a, b) => a.x - b.x);
    const places = between(few), many = places.filter((_, i) => few[i].y !== few[i + 1].y);
    assert.deepEqual([hand(few, many, few), next.length], [0, 40]);
    const single = lowest(places, places.map((cut) => hand(few, [cut], few)));
    const [a, b] = [hand(few, many, next), hand(few, [single], next)];
    tally[a > b ? "worse" : a < b ? "better" : "same"]++;
    all.push(a), one.push(b);
  }
  said(
    [`${tally.worse} volte, e meglio ${tally.better}. Le altre ${tally.same} volte`, `sbaglia ${mean(all).toFixed(1)} pinguini nuovi su 40, la seconda ${mean(one).toFixed(1)}`],
    [`${tally.worse} times, and better ${tally.better} times. The other ${tally.same} times`, `gets ${mean(all).toFixed(1)} new penguins out of 40 wrong, the second ${mean(one).toFixed(1)}`],
  );
});

test("every sign of the code is explained before the panel that shows it", () => {
  const shown: Record<string, string[]> = {
    interval: ["return", "Math.floor", "/", "*"],
    learn: ["for", "const", "[]", "push", "===", "=>", "usual"],
    error: ["if", "!==", "for (const p of judged)", "answers.length", "p.x", "p.y"],
    rounds: ["shuffle", "%", "i % k", "yield"],
    shuffle: ["sort", "map"],
    majority: ["tie"],
  };
  for (const locale of ["it", "en"] as const) {
    const text = textOf(locale), section = text.slice(text.search(/^## (Il codice|The code)$/m));
    for (const [region, signs] of Object.entries(shown)) {
      const before = section.slice(0, section.indexOf(`region="${region}"`));
      const code = [...before.matchAll(/`([^`]+)`/g)].map(([, inline]) => inline).join("\n");
      for (const sign of signs) assert.ok(code.includes(sign), `${locale}: "${sign}" is not explained before the panel "${region}"`);
    }
  }
});

test("the Python example is the one that was run, the same in both languages", () => {
  const [it, en] = (["it", "en"] as const).map((locale) => /```python\n([\s\S]*?)```/.exec(textOf(locale))![1]);
  assert.equal(it, en);
  assert.match(it, /'max_depth': 3[\s\S]*# 0\.237[\s\S]*# 0\.194/);
  assert.equal((13 / 67).toFixed(3), "0.194");
  said(["13 errori su 67"], ["13 errors out of 67"]);
});
