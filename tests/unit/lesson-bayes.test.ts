// The lesson "Probabilità e teorema di Bayes": the theorem against the same answer found by counting, and the numbers in
// its two texts against the code.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { test } from "node:test";
import { bayes, chain, draw, ifGood, ifSpam, prior, shareOf, thousand } from "../../src/contents/learn/lessons/probabilita-e-bayes/model.ts";
import { ALL, countsOf, GOOD, SPAM, together, WORDS } from "../../src/contents/learn/lessons/probabilita-e-bayes/messages.ts";

const folder = resolve(import.meta.dirname, "../../src/contents/learn/lessons/probabilita-e-bayes");
const near = (value: number, expected: number) => assert.ok(Math.abs(value - expected) < 1e-9, `${value} is not ${expected}`);
const textOf = (locale: "it" | "en") => readFileSync(resolve(folder, `${locale}.mdx`), "utf-8").replace(/\r\n/g, "\n").replaceAll("\u00a0", " ").replaceAll("’", "'").replace(/<\/?En>/g, "");
function said(it: string[], en: string[]) {
  for (const [locale, phrases] of [["it", it], ["en", en]] as const) {
    const text = textOf(locale);
    for (const phrase of phrases) assert.ok(text.includes(phrase), `${locale}.mdx does not say "${phrase}"`);
  }
}
/** 0.7468 → "74.7", and "74,7" in Italian. */
const point = (share: number, digits = 1) => String(Number((100 * share).toFixed(digits)));
const comma = (text: string | number) => String(text).replace(".", ",");
const free = countsOf("free"), call = countsOf("call"), you = countsOf("you"), love = countsOf("love");
const after = (p: number, { ifSpam, ifGood } = free) => bayes(p, ifSpam, ifGood);

test("on the collection the theorem gives what counting gives", () => {
  assert.deepEqual([SPAM, GOOD, ALL], [747, 4827, 5574]);
  for (const word of WORDS) near(after(SPAM / ALL, countsOf(word)), countsOf(word).share);
  // Any share of spam: the same answer from the odds, a way that never adds up the two groups.
  for (const p of [0.01, 0.02, 0.05, 0.3, 0.6]) {
    const odds = (p / (1 - p)) * (free.ifSpam / free.ifGood);
    near(after(p), odds / (1 + odds));
    near([...thousand(p, free.ifSpam, free.ifGood)].at(-1)!.after, after(p));
  }
});

test("the order of the clues does not change where they lead", () => {
  const p = [["free", "call"], ["call", "free"]].map((words) => [...chain(SPAM / ALL, words.map(countsOf))].at(-1)!.p);
  near(p[0], p[1]);
  const share = together.spam / (together.spam + together.good);
  said([`Il calcolo dice ${comma(point(p[0]))}%`, `sono ${together.spam + together.good}, e gli spam sono ${together.spam}: l'${comma(point(share))}%`, `il ${comma(point(call.ifGood))}%`, `${together.good} volte su ${free.good}, il ${comma(point(together.good / free.good))}%`],
    [`The calculation says ${point(p[0])}%`, `there are ${together.spam + together.good} messages with both words, and ${together.spam} are spam: ${point(share)}%`, `${point(call.ifGood)}%`, `${together.good} times in ${free.good}, or ${point(together.good / free.good)}%`]);
});

test("the draws: nobody twice, the same for everyone, and what the text says of them", () => {
  const at = (seed: number, n: number) => shareOf(draw(SPAM, GOOD, seed), n);
  assert.equal(shareOf(draw(SPAM, GOOD, 3), ALL), SPAM / ALL);
  assert.deepEqual(draw(SPAM, GOOD, 5), draw(SPAM, GOOD, 5));
  assert.deepEqual([at(1, 10), at(1, 100)], [0, 0.15]);
  said(["0 su 10. Dopo 100 messaggi è al 15%, dopo 1000 al 14,8%"], ["0 out of 10. After 100 messages it is at 15%, after 1000 at 14.8%"]);
  assert.equal(point(at(1, 1000)), "14.8");
  const seeds = Array.from({ length: 14 }, (_, i) => i + 1), lucky = seeds.filter((seed) => at(seed, 10) >= 0.3);
  assert.deepEqual(lucky, [2, 10, 12]);
  assert.deepEqual([...new Set(lucky.map((seed) => at(seed, 10)))], [0.3, 0.4]);
  for (const seed of lucky) assert.ok(at(seed, 1000) >= 0.12 && at(seed, 1000) <= 0.14);
  // Every line fits its drawing, which ends at 40%.
  for (const seed of seeds) for (let n = 10; n <= 1000; n += 10) assert.ok(at(seed, n) <= 0.4);
});

test("the numbers of the collection in both texts", () => {
  assert.equal(point(SPAM / ALL), "13.4");
  const it = [free.share, free.ifSpam].map((v) => comma(point(v))), en = [free.share, free.ifSpam].map((v) => point(v));
  said([`sono ${free.spam + free.good}, e ${free.spam} sono spam: il ${it[0]}%`, `${love.spam} spam su ${love.spam + love.good}, il ${comma(point(love.share))}%`, `${you.spam} spam su ${you.spam + you.good} messaggi, il ${comma(point(you.share))}%`, `ottieni il ${it[1]}%`, `${free.good} su ${GOOD}: l'${comma(point(free.ifGood, 2))}%`],
    [`there are ${free.spam + free.good} messages left, and ${free.spam} are spam: ${en[0]}%`, `${love.spam} spam out of ${love.spam + love.good}, or ${point(love.share)}%`, `${you.spam} spam out of ${you.spam + you.good} messages, or ${point(you.share)}%`, `you get ${en[1]}%`, `${free.good} out of ${GOOD}: ${point(free.ifGood, 2)}%`]);
  assert.deepEqual([countsOf("prize").spam, countsOf("prize").good], [84, 0]);
  assert.deepEqual(WORDS.filter((word) => Math.abs(countsOf(word).share - SPAM / ALL) < 0.03), ["you"]);
});

test("the texts: costs and limits", () => {
  // A table with a cell for each combination of words present and absent, counted by writing them all.
  const combinations = (words: number): boolean[][] => (words ? combinations(words - 1).flatMap((row) => [[...row, true], [...row, false]]) : [[]]);
  const words = WORDS.length, cells = (words: number) => 2 ** words;
  assert.equal(combinations(words).length, cells(words));
  const [chained, counted, here, mine] = [after(after(SPAM / ALL), call), together.spam / (together.spam + together.good), after(SPAM / ALL), after(0.02)].map((share) => point(share));
  said(
    [`qui ${ALL}. Poi ogni risposta`, `con ${words} parole, ${2 * words}`, `con ${words} ha ${cells(words)} caselle per gruppo, con 20 ne ha ${cells(20)}`, `è spam il ${comma(here)}% dei messaggi, ma solo il ${comma(point(free.ifSpam))}% dello spam`, `dice ${comma(chained)}% dove i messaggi veri dicono ${comma(counted)}%`, `con il ${comma(point(SPAM / ALL))}% della raccolta «free» dà il ${comma(here)}%, con il tuo 2% dà il ${comma(mine)}%`],
    [`here ${ALL}. After that, each answer`, `with ${words} words, ${2 * words}`, `with ${words} it has ${cells(words)} cells per group, with 20 it has ${cells(20)}`, `${here}% of the messages are spam, but only ${point(free.ifSpam)}% of the spam`, `says ${chained}% where the real messages say ${counted}%`, `with the ${point(SPAM / ALL)}% of the collection “free” gives ${here}%, with your 2% it gives ${mine}%`],
  );
});

test("the thousand messages, the code's numbers and the exercises", () => {
  const { withSpam, withGood, after: p } = [...thousand(0.02, free.ifSpam, free.ifGood)].at(-1)!;
  assert.deepEqual([withSpam.toFixed(2), withGood.toFixed(2), (withSpam + withGood).toFixed(2), point(p, 0)], ["4.66", "11.98", "16.64", "28"]);
  said(["circa 4,66", "circa 11,98", "4,66 / 16,64, il 28%"], ["about 4.66", "about 11.98", "4.66 / 16.64, or 28%"]);
  assert.deepEqual([point(after(0.05)), point(after(0.04))], ["50.1", "44.3"]);
  assert.deepEqual([prior, ifSpam, ifGood], [0.02, 0.233, 0.0122]);
  near(prior * ifSpam, 0.00466);
  near(prior * ifSpam + (1 - prior) * ifGood, 0.016616);
  assert.equal(bayes(prior, ifSpam, ifGood).toFixed(2), "0.28");
  assert.equal(point(bayes(0.5, ifSpam, ifGood), 0), "95");
  near(bayes(0.2, 1 / 2, 1 / 8), 0.5);
  near(bayes(0.4, 3 / 10, 1 / 15), 0.75);
  near(bayes(0.001, 0.99, 0.01), 99 / 1098);
  near(bayes(0.3, 0.3, 0.3), 0.3);
});
