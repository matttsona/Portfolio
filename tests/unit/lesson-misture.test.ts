// The lesson "Gruppi sfumati: misture di gaussiane ed EM": EM's guarantee, the stored mixtures of the penguins, and the
// numbers in its two texts. (The same mixtures were also found with scikit-learn.)
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { test } from "node:test";
import { FITS } from "../../src/contents/learn/lessons/misture-gaussiane/fits.ts";
import { bell, em, refit, score, shares, type Bell } from "../../src/contents/learn/lessons/misture-gaussiane/model.ts";
import { ALL, FLIPPERS, SCALED, SPECIES } from "../../src/contents/learn/lessons/misture-gaussiane/penguins.ts";
import { bic, climb, groupsOf, heightAt, kmeansBest, mixture, numbersOf, outline, shares as belongs, type Hill } from "../../src/contents/learn/lessons/misture-gaussiane/plane.ts";
import { agreement, SHAPES } from "../../src/contents/learn/lessons/misture-gaussiane/shapes.ts";

const folder = resolve(import.meta.dirname, "../../src/contents/learn/lessons/misture-gaussiane");
const textOf = (locale: "it" | "en") => readFileSync(resolve(folder, `${locale}.mdx`), "utf-8").replace(/\r\n/g, "\n").replaceAll("\u00a0", " ").replaceAll("’", "'").replaceAll("−", "-").replace(/<\/?(En|Concept|Term)[^>]*>/g, "");
/** The Italian phrase is written with points: "0.132" is looked for as "0,132". */
function said(it: string[], en: string[]) {
  for (const [locale, phrases] of [["it", it.map((phrase) => phrase.replace(/(\d)\.(\d)/g, "$1,$2"))], ["en", en]] as const) {
    const text = textOf(locale);
    for (const phrase of phrases) assert.ok(text.includes(phrase), `${locale}.mdx does not say "${phrase}"`);
  }
}
const near = (a: number, b: number, by = 1e-6) => assert.ok(Math.abs(a - b) <= by, `${a} is not ${b}`);
/** Rounds of EM until the gain is under a millionth, as in the demo. */
function run(means: number[], spread: number) {
  let bells: Bell[] = means.map((mean) => ({ weight: 1 / means.length, mean, spread }));
  const scores = [score(FLIPPERS, bells)];
  do {
    bells = refit(FLIPPERS, shares(FLIPPERS, bells));
    scores.push(score(FLIPPERS, bells));
  } while (scores.at(-1)! - scores.at(-2)! >= 1e-6);
  return { bells, scores, rounds: scores.length - 1 };
}

test("a bell covers an area of 1, and 68 and 95 out of 100 within one and two widths", () => {
  const area = (from: number, to: number) => Array.from({ length: 4000 }, (_, i) => bell(from + ((to - from) * (i + 0.5)) / 4000, 10, 3)).reduce((a, b) => a + b, 0) * ((to - from) / 4000);
  near(area(-20, 40), 1);
  assert.deepEqual([area(7, 13), area(4, 16)].map((part) => Math.round(100 * part)), [68, 95]);
});

test("EM never lowers the likelihood, and both starts arrive at the same bells", () => {
  const far = run([172, 231], 5), close = run([175, 180], 10);
  for (const { scores } of [far, close]) scores.slice(1).forEach((now, i) => assert.ok(now >= scores[i] - 1e-12));
  assert.deepEqual([far.rounds, close.rounds], [13, 43]);
  for (const { bells } of [far, close]) assert.deepEqual(bells.map(({ weight, mean, spread }) => [Math.round(100 * weight), mean.toFixed(1), spread.toFixed(1)]), [[60, "190.9", "6.5"], [40, "216.0", "7.3"]]);
  said(["al tredicesimo", "ne servono 43", "| Prima | 60% | 190.9 mm | 6.5 mm |", "| Seconda | 40% | 216.0 mm | 7.3 mm |"], ["at the thirteenth", "it takes 43", "| First | 60% | 190.9 mm | 6.5 mm |", "| Second | 40% | 216.0 mm | 7.3 mm |"]);
  // "The second bell is almost all gentoo", and the first has the other two.
  const second = shares(FLIPPERS, far.bells).map((own) => own[1] > 0.5), count = (species: string, side: boolean) => second.filter((is, i) => is === side && SPECIES[i] === species).length;
  assert.ok(count("G", true) / second.filter(Boolean).length > 0.9);
  assert.ok(count("G", false) < 5);
});

test("the bells placed by hand", () => {
  const good: number[][] = [];
  let best = { value: -Infinity, at: [0, 0, 0] };
  for (let one = 172; one <= 231; one++) for (let two = one; two <= 231; two++) for (let spread = 3; spread <= 20; spread++) {
    const value = score(FLIPPERS, [one, two].map((mean) => ({ weight: 0.5, mean, spread })));
    if (value > -4) good.push([one, two, spread]);
    if (value > best.value) best = { value, at: [one, two, spread] };
  }
  assert.deepEqual([0, 1, 2].map((i) => [Math.min(...good.map((g) => g[i])), Math.max(...good.map((g) => g[i]))]), [[188, 193], [212, 219], [6, 9]]);
  assert.deepEqual([best.at, best.value.toFixed(2)], [[191, 216, 7], "-3.95"]);
  // One bell: its best is the mean and the standard deviation.
  assert.equal(score(FLIPPERS, refit(FLIPPERS, FLIPPERS.map(() => [1]))).toFixed(2), "-4.06");
  said(["fra 188 e 193 mm, l'altra fra 212 e 219, con una larghezza da 6 a 9", "fa -3.95", "oltre -4.06"], ["between 188 and 193 mm, the other between 212 and 219, with a width from 6 to 9", "it gives -3.95", "past -4.06"]);
});

test("how much a flipper belongs to each bell", () => {
  const { bells } = run([172, 231], 5), first = (flipper: number) => Math.round(100 * shares([flipper], bells)[0][0]);
  assert.deepEqual([195, 200, 203, 204, 210].map(first), [99, 87, 59, 46, 3]);
  assert.deepEqual(bells.map(({ weight, mean, spread }) => (weight * bell(200, mean, spread)).toFixed(3)), ["0.014", "0.002"]);
  assert.ok(first(150) === 100);
});

test("seven numbers, by hand", () => {
  const steps = [...em()], six = steps.filter((_, i) => i % 2 === 0).map(({ own }) => Math.round(100 * own[3][0]));
  assert.deepEqual(six.slice(0, 3), [75, 92, 100]);
  assert.equal(steps.length, 24);
  // (Any numbers the reader may write: no NaN.)
  for (const values of [[0, 99], [5, 5, 5], [0, 0, 0, 99, 50], [0, 1, 2, 3, 97, 98, 99, 49, 50, 51, 48, 52]]) for (const { bells } of em(values, 40)) for (const own of bells) assert.ok(Object.values(own).every(Number.isFinite), values.join());
});

test("a hill: an area of 1, and its outline at the widths asked for", () => {
  const hill: Hill = { weight: 1, x: 1, y: -1, xx: 0.5, yy: 0.8, xy: 0.4 };
  let volume = 0;
  for (let x = -6; x < 8; x += 0.05) for (let y = -8; y < 6; y += 0.05) volume += heightAt({ x, y }, hill) * 0.0025;
  near(volume, 1, 1e-3);
  const top = heightAt(hill, hill);
  for (const point of outline(hill, 2)) near(heightAt(point, hill) / top, Math.exp(-2));
});

test("the shapes: k-means, two bells, and the trap of the strips", () => {
  const right = Object.values(SHAPES).map(({ points, made }) => [agreement(kmeansBest(points, 2), made), agreement(groupsOf(mixture(points, 2).own), made), points.length]);
  assert.deepEqual(right, [[87, 160, 160], [123, 175, 175], [88, 81, 160]]);
  const { points } = SHAPES.strips, stuck = climb(points, 2, kmeansBest(points, 2));
  assert.deepEqual([stuck.total, mixture(points, 2).total].map((total) => (total / points.length).toFixed(2)), ["-3.70", "-3.10"]);
  said(["| Strisce | 87 su 160 | 160 su 160 |", "| Grande e piccolo | 123 su 175 | 175 su 175 |", "| Anello | 88 su 160 | 81 su 160 |", "media di -3.70", "arriva a -3.10"], ["| Strips | 87 of 160 | 160 of 160 |", "| Large and small | 123 of 175 | 175 of 175 |", "| Ring | 88 of 160 | 81 of 160 |", "likelihood of -3.70", "reaches -3.10"]);
});

test("the penguins with one to six bells", () => {
  const look = FITS.map((hills, i) => {
    const { own, total } = belongs(SCALED, hills), groups = groupsOf(own), species = hills.map((_, g) => ["A", "C", "G"].map((one) => groups.filter((mine, j) => mine === g && SPECIES[j] === one).length));
    return { own, total, groups, species, bic: bic(total, i + 1, SCALED.length) };
  });
  // The stored ones are what the search finds.
  for (const k of [1, 2, 3]) near(mixture(SCALED, k).total, look[k - 1].total, 0.05);
  assert.deepEqual(look.map(({ bic }) => bic.toFixed(1)), ["1777.8", "1654.1", "1622.1", "1632.1", "1648.9", "1670.9"]);
  look.slice(1).forEach(({ total }, i) => assert.ok(total > look[i].total));
  assert.deepEqual([numbersOf(3), numbersOf(4), Math.log(342).toFixed(2)], [17, 23, "5.83"]);
  const { own, groups, species } = look[2], main = species.map((row) => "ACG"[row.indexOf(Math.max(...row))]);
  assert.equal(new Set(main).size, 3);
  const unsure = own.map((parts) => Math.max(...parts) < 0.9), wrong = groups.map((g, i) => main[g] !== SPECIES[i]);
  assert.deepEqual([unsure.filter(Boolean).length, wrong.filter(Boolean).length, wrong.filter((is, i) => is && unsure[i]).length], [39, 17, 10]);
  // The one closest to half and half between two bells.
  const halves = own.map((parts) => [...parts].sort((a, b) => b - a)), i = halves.findIndex(([a, b]) => Math.round(100 * a) === 52 && Math.round(100 * b) === 48);
  assert.deepEqual(ALL[i], { x: 210, y: 50.8 });
  const five = look[4], alone = five.species.findIndex((row) => row.reduce((a, b) => a + b) === 1);
  assert.deepEqual(ALL[five.groups.indexOf(alone)], { x: 181, y: 58 });
  said(["con 1622.1", "risale a 1632.1", "325 pinguini su 342", "per 39 pinguini", "Dei 17 messi", "10 sono fra quei 39", "210 mm e un becco di 50.8: sta al 52%"], ["with 1622.1", "back up to 1632.1", "325 penguins out of 342", "about 39 penguins", "Of the 17 put", "10 are among those 39", "210 mm and a bill of 50.8: it is 52%"]);
});

test("the texts: costs and limits", () => {
  const n = SCALED.length, sums = n * 3 * 2 * 2, { rounds } = climb(SCALED, 3, kmeansBest(SCALED, 3)), { points, made } = SHAPES.ring;
  const ring = agreement(groupsOf(mixture(points, 2).own), made), centre = 10, pairs = (10 * 11) / 2;
  said(
    [`${n} × 3 × 2 × 2 = ${sums} conti a giro`, `tre campane bastano ${numbersOf(3)} numeri`, `${n} × 3 = ${n * 3} numeri`, "del 90% per 39, e fra quelli c'erano 10 dei suoi 17 errori", "160 punti su 160, dove k-means si fermava a 87", `le servono altri ${rounds} giri. E ogni giro ha ${sums} conti, dove k-means ne faceva ${n * 3 * 2}`, `ne indovina ${ring} su ${points.length}`, `ogni campana ha ${centre + pairs} numeri da scegliere`, "si ferma a una verosimiglianza media di -3.70 invece che di -3.10"],
    [`${n} × 3 × 2 × 2 = ${sums} steps a round`, `Three bells take only ${numbersOf(3)} numbers`, `${n} × 3 = ${n * 3} numbers`, "90% sure about 39, and 10 of its 17 mistakes were among them", "160 points out of 160 in the right place, where k-means stopped at 87", `it needs another ${rounds} rounds. And each round takes ${sums} steps, where k-means took ${n * 3 * 2}`, `it gets ${ring} right out of ${points.length}`, `each bell has ${centre + pairs} numbers to choose`, "stops at a mean likelihood of -3.70 instead of -3.10"],
  );
});
