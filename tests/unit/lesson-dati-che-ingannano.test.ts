// The lesson "Dati che ingannano": its calculations, and the numbers in its two texts against the code.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { test } from "node:test";
import { choose, compare, noise, rounds } from "../../src/contents/learn/lessons/dati-che-ingannano/model.ts";
import {
  AREA, ballots, biasOf, COLUMNS, DEADLY, DEPARTMENTS, DIGEST, fly, holes, home, known, LISTS, noiseOf, overall, PART_NAMES, PASSENGERS, PLANES, polls, POLLS, rateOf, right, shares, SIZES, SURVIVORS, total, TOWN, TRUTH, typical,
} from "../../src/contents/learn/lessons/dati-che-ingannano/samples.ts";

const close = (value: number, wanted: number, within: number, what = "") => assert.ok(Math.abs(value - wanted) <= within, `${what} ${value} is not ${wanted} ± ${within}`);
const mean = (all: readonly number[]) => all.reduce((a, b) => a + b, 0) / all.length;
/** The errors of the two ways, out of 50. */
function wrong(columns: number, seed: number, keep = 20): { before: number; inside: number } {
  let before = 0, inside = 0;
  for (const round of rounds(noise(columns, seed), keep)) {
    before += round.before.filter(Boolean).length;
    inside += round.inside.filter(Boolean).length;
  }
  return { before, inside };
}

test("the noise: the same for the same seed, and a column's two means worked out by hand", () => {
  assert.deepEqual(noise(20, 7), noise(20, 7));
  const rows = noise();
  assert.deepEqual([rows.length, rows[0].x.length], [50, 2000]);
  assert.deepEqual(compare([{ x: [1], y: 0 }, { x: [3], y: 0 }, { x: [7], y: 1 }], 0), { gap: 5, middle: 4.5 });
  const kept = choose(rows, 20), least = Math.min(...kept.map((j) => Math.abs(compare(rows, j).gap)));
  assert.equal(new Set(kept).size, 20);
  assert.equal(rows[0].x.filter((_, j) => Math.abs(compare(rows, j).gap) > least).length, 19);
});

// (The four pairs are also those of a separate calculation in Python, with scikit-learn's NearestCentroid.)
test("the columns chosen before the rounds mislead, chosen inside they do not", () => {
  assert.deepEqual([wrong(2000, 1), wrong(20, 1), wrong(200, 1), wrong(500, 3)], [{ before: 3, inside: 26 }, { before: 24, inside: 24 }, { before: 6, inside: 28 }, { before: 6, inside: 23 }]);
  const many = Array.from({ length: 200 }, (_, i) => wrong(2000, i + 1)), before = 2 * mean(many.map((one) => one.before)), inside = 2 * mean(many.map((one) => one.inside));
  close(before, 5.3, 0.05);
  close(inside, 50, 0.05);
  said(["le medie sono 5.3% e 50.0%", "sbaglia 3 righe su 50, il 6%. Sotto ne sbaglia 26, il 52%", "24 errori su 50", "dal 6% al 52%"], ["the means are 5.3% and 50.0%", "gets 3 rows out of 50 wrong, 6%. Below, it gets 26 wrong, 52%", "24 mistakes out of 50", "from 6% to 52%"]);
});

test("the polls: their noise is the one of the formula, and only the list makes the bias", () => {
  assert.deepEqual([TOWN.phone.people + TOWN.other.people, TRUTH, LISTS.phone], [100_000, 0.55, 0.4]);
  for (const list of ["everybody", "phone"] as const) for (const size of SIZES) {
    const shares = polls(list, size), middle = mean(shares);
    assert.equal(shares.length, POLLS);
    close(middle, LISTS[list], 4 * noiseOf(list, size) / Math.sqrt(POLLS), `${list} ${size}`);
    close(Math.sqrt(mean(shares.map((share) => (share - middle) ** 2))) / noiseOf(list, size), 1, 0.25, `${list} ${size}`);
  }
  assert.ok(noiseOf("everybody", 100) > 0.03 && noiseOf("everybody", 400) < 0.03);
  close(biasOf("phone"), -0.15, 1e-12);
  const [small, large] = [(100 * typical("everybody", 25)).toFixed(1), (100 * typical("phone", 6400)).toFixed(0)];
  said(["di -15 punti", `errore tipico di ${large} punti`, `ne dà ${small}`, `= ${noiseOf("everybody", 400).toFixed(3)}, cioè 2.5 punti`], ["is -15 points", `typical error of ${large} points`, `gives ${small}`, `= ${noiseOf("everybody", 400).toFixed(3)}, that is, 2.5 points`]);
});

test("the ballots of 1936: two different stories, the same result", () => {
  const { back, sent, roosevelt, landon, real } = DIGEST, whole = (value: number) => Math.round(100 * value);
  assert.deepEqual([whole(back / sent), whole(roosevelt / back), whole(landon / back)], [24, 41, 54]);
  for (const story of [ballots(0.61, 0.16, 0.36), ballots(0.41, 0.24, 0.24)]) assert.deepEqual([whole(story.back), whole(story.share)], [24, 41]);
  assert.equal((100 * Math.sqrt((real * (1 - real)) / back)).toFixed(2), "0.03");
  assert.equal(whole(real) - whole(roosevelt / back), 20);
  assert.ok(textOf("it").includes("Ne tornarono 2.376.523"));
  said(["il rumore è di 0.03 punti", "risponde il 16% degli elettori di Roosevelt e il 36% degli altri"], ["2,376,523 came back", "the noise is 0.03 points", "16% of Roosevelt's voters answer and 36% of the others"]);
});

test("the planes: the best armour goes where the planes that came back have the fewest holes for their surface", () => {
  assert.equal(PART_NAMES.reduce((sum, part) => sum + AREA[part], 0), 100);
  const none = fly("none"), saved = PART_NAMES.map((part) => home(fly(part))), seen = holes(none.filter(({ back }) => back)), every = holes(none);
  assert.deepEqual([none.length, home(none), home(fly("engines")), Math.max(...saved)], [PLANES, 141, 174, 174]);
  assert.equal(saved.filter((back) => back === 174).length, 1);
  // The hits are the same whatever the armour, and fall on each part as much as it is large.
  assert.deepEqual(holes(fly("wings")), every);
  const all = Object.values(every).reduce((a, b) => a + b, 0), left = Object.values(seen).reduce((a, b) => a + b, 0);
  for (const part of PART_NAMES) close(every[part] / all, AREA[part] / 100, 0.04, part);
  const share = seen.engines / left, any = 1 - PART_NAMES.reduce((sum, part) => sum + (AREA[part] / 100) * DEADLY[part], 0);
  assert.deepEqual([share.toFixed(2), any.toFixed(3), (0.11 / 0.16 * any).toFixed(2), Math.max(...PART_NAMES.map((part) => seen[part]))], ["0.11", "0.851", "0.59", seen.wings]);
  said(["tornano 174 aerei invece di 141", "I motori sono il 16% della superficie", "solo l'11% dei fori", "0.11 / 0.16 × 0.851 = 0.59"], ["174 planes come back instead of 141", "The engines are 16% of the surface", "only 11% of the holes", "0.11 / 0.16 × 0.851 = 0.59"]);
});

test("Berkeley: the counts of the source, and where the result turns around", () => {
  assert.deepEqual([total("men", "asked"), total("men", "in"), total("women", "asked"), total("women", "in")], [2691, 1198, 1835, 557]);
  for (const group of ["men", "women"] as const) close(overall(group), total(group, "in") / total(group, "asked"), 1e-12);
  for (const moved of [0, 40, 100]) close(shares("women", moved).reduce((a, b) => a + b, 0), 1, 1e-12);
  assert.equal(DEPARTMENTS.filter((department) => rateOf(department, "women") > rateOf(department, "men")).length, 4);
  assert.ok(overall("women", 66) < overall("men") && overall("women", 67) > overall("men"));
  for (const department of DEPARTMENTS.slice(2)) for (const group of ["men", "women"] as const) assert.ok(rateOf(department, group) > 0.05 && rateOf(department, group) < 0.4);
  const two = (group: "men" | "women") => Math.round(100 * (shares(group)[0] + shares(group)[1])), rate = (moved: number) => (100 * overall("women", moved)).toFixed(1), men = (100 * overall("men")).toFixed(1);
  const [a] = DEPARTMENTS, first = (group: "men" | "women") => Math.round(100 * rateOf(a, group));
  said([`il ${men}% degli uomini e il ${rate(0)}% delle donne`, `sono l'${first("women")}% contro il ${first("men")}%`, `degli uomini, il ${two("men")}%`, `Fra le donne è il ${two("women")}%`, `le donne passano al ${rate(67)}%`, `arrivano al ${rate(100)}%`],
    [`${men}% of the men and ${rate(0)}% of the women`, `it is ${first("women")}% against ${first("men")}%`, `of the men, ${two("men")}%`, `Among the women it is ${two("women")}%`, `women go to ${rate(67)}%`, `they reach ${rate(100)}%`]);
});

test("the Titanic: what each column gives, and the one that already knows", () => {
  const share = (count: number) => (100 * count / PASSENGERS).toFixed(1);
  assert.deepEqual([PASSENGERS, SURVIVORS, right([]), right(known(0)), right(known(1)), right(known(2))], [1309, 500, 809, 1048, 1277, 1277]);
  assert.deepEqual([right(["body"]), right(["boat"])], [809, 1277]);
  assert.deepEqual(known(0), COLUMNS.slice(0, 3).map(({ name }) => name));
  said([`arriva all'${share(right(known(0)))}%`, `dà il ${share(right([]))}%`, `sale al ${share(right(known(1)))}%, con ${PASSENGERS - right(known(1))} errori`], [`reaches ${share(right(known(0)))}%`, `gives ${share(right([]))}%`, `rises to ${share(right(known(1)))}%, with ${PASSENGERS - right(known(1))} mistakes`]);
});

test("the smaller numbers: the exercises, the counts of the costs, what the texts only mention", () => {
  const counts = (text: string) => textOf("it").replace(/(\d)\.(\d{3})/g, "$1$2").includes(text) && textOf("en").replace(/(\d),(\d{3})/g, "$1$2").includes(text);
  // The two number exercises, and the clinic's X-rays.
  assert.deepEqual([Math.hypot(3, 4), 0.25 * 80 + 0.75 * 20, 0.75 * 80 + 0.25 * 20, 1000 / 200], [5, 35, 65, 5]);
  for (const locale of ["it", "en"]) assert.match(textOf(locale), /answer=\{5\}[\s\S]*answer=\{35\}/);
  assert.equal(total("men", "asked") + total("women", "asked"), 4526);
  assert.equal((100 * noiseOf("everybody", 100)).toFixed(0), "5");
  assert.equal(DEADLY.engines, 0.5);
  const rows = noise(), round = rows.filter((_, i) => i % 5 !== 0);
  assert.deepEqual([5 * round.length * rows[0].x.length, rows.length * rows[0].x.length, (8 * rows.length * rows[0].x.length) / 1000], [400_000, 100_000, 800]);
  let compared = 0;
  rows[0].x.map((_, j) => Math.abs(compare(round, j).gap)).sort((a, b) => (compared++, b - a));
  close(compared, 19_000, 500, "comparisons");
  assert.ok(counts("5 × 40 × 2000 = 400000") && counts("50 × 2000 = 100000") && counts("1309") && counts("4526") && counts("19000"));
  said(["lascia tornare 851 volte su 1000", "deciso da noi è 0.5", "Con 100 persone erano 5", "i 121 passeggeri", "Con 5 lastre a testa"],
    ["lets the plane return 851 times out of 1000", "we had decided is 0.5", "With 100 people it was 5", "the 121 passengers", "100,000 numbers, 800 kB", "With 5 X-rays each"]);
});

test("the data say where they come from, and name nobody", () => {
  for (const name of ["titanic", "berkeley"]) {
    const file = JSON.parse(readFileSync(resolve(import.meta.dirname, `../../src/contents/learn/lessons/dati-che-ingannano/data/${name}.json`), "utf-8"));
    assert.ok(file.source && file.licence, name);
  }
  const { groups } = JSON.parse(readFileSync(resolve(import.meta.dirname, "../../src/contents/learn/lessons/dati-che-ingannano/data/titanic.json"), "utf-8"));
  assert.equal(groups.reduce((sum: number, group: number[]) => sum + group[6], 0), 1309);
  assert.equal(groups.filter((group: number[]) => group[4]).reduce((sum: number, group: number[]) => sum + group[6], 0), 121);
  assert.ok(groups.every((group: number[]) => !group[4] || !group[5]));
});

/** A lesson's text as the reader finds it: the marks out, the signs plain. */
const textOf = (locale: string) => readFileSync(resolve(import.meta.dirname, `../../src/contents/learn/lessons/dati-che-ingannano/${locale}.mdx`), "utf-8")
  .replace(/<\/?(Term|Concept|En)[^>]*>/g, "").replace(/\s+/g, " ").replaceAll("’", "'").replaceAll("−", "-");
/** The Italian text has the comma where the English one has the point. */
function said(it: string[], en = it): void {
  for (const [locale, phrases] of [["it", it.map((phrase) => phrase.replace(/(\d)\.(\d)/g, "$1,$2"))], ["en", en]] as const) {
    const text = textOf(locale);
    for (const phrase of phrases) assert.ok(text.includes(phrase), `${locale}.mdx does not say "${phrase}"`);
  }
}
