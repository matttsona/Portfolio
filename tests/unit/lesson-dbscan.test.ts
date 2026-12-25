// The lesson "Gruppi fitti: DBSCAN e HDBSCAN": the groups against a definition written another way, and the numbers in
// its two texts. (Both methods were also run with scikit-learn on the same points: the same groups, but for ties.)
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { test } from "node:test";
import { dbscan, neighbours } from "../../src/contents/learn/lessons/dbscan/model.ts";
import { portraits, QUAKES, YEARS } from "../../src/contents/learn/lessons/dbscan/quakes.ts";
import { FEW, SHAPES } from "../../src/contents/learn/lessons/dbscan/shapes.ts";
import { groupsOf, hdbscan, nearOf, reach } from "../../src/contents/learn/lessons/dbscan/space.ts";

const folder = resolve(import.meta.dirname, "../../src/contents/learn/lessons/dbscan");
const textOf = (locale: "it" | "en") => readFileSync(resolve(folder, `${locale}.mdx`), "utf-8").replace(/\r\n/g, "\n").replaceAll("\u00a0", " ").replaceAll("’", "'").replace(/<\/?(En|Concept|Term)[^>]*>/g, "");
/** The Italian phrase is written with points: "0.132" is looked for as "0,132". */
function said(it: string[], en: string[]) {
  for (const [locale, phrases] of [["it", it.map((phrase) => phrase.replace(/(\d)\.(\d)/g, "$1,$2"))], ["en", en]] as const) {
    const text = textOf(locale);
    for (const phrase of phrases) assert.ok(text.includes(phrase), `${locale}.mdx does not say "${phrase}"`);
  }
}
const sizes = (groups: number[]) => Array.from({ length: Math.max(-1, ...groups) + 1 }, (_, g) => groups.filter((own) => own === g).length).sort((a, b) => b - a);
const alone = (groups: number[]) => groups.filter((g) => g < 0).length;

test("eight numbers on a line, by hand", () => {
  const near = neighbours();
  assert.deepEqual(near.map(({ length }) => length), [2, 4, 3, 3, 3, 3, 3, 1]);
  const run = dbscan(near);
  let step = run.next();
  while (!step.done) step = run.next();
  assert.deepEqual(step.value, [0, 0, 0, 0, 1, 1, 1, -1]);
});

test("a group is a chain of core points, with whoever is in their circles", () => {
  for (const [points, radius, least] of [[FEW, 1.2, 4], [SHAPES.noisy.points, 0.6, 5], [SHAPES.ring.points, 0.8, 8]] as const) {
    const near = nearOf(points, radius), { groups, core } = groupsOf(points, radius, least);
    // The chains, spread by repetition instead of with a queue.
    const chain = points.map((_, i) => (core[i] ? i : -1));
    for (let moved = true; moved;) {
      moved = false;
      near.forEach((own, i) => core[i] && own.forEach((j) => core[j] && chain[j] < chain[i] && ((chain[i] = chain[j]), (moved = true))));
    }
    points.forEach((_, i) => points.forEach((_, j) => core[i] && core[j] && assert.equal(groups[i] === groups[j], chain[i] === chain[j])));
    points.forEach((_, i) => {
      if (core[i]) return;
      const around = near[i].filter((j) => core[j]).map((j) => groups[j]);
      assert.ok(around.length ? around.includes(groups[i]) : groups[i] === -1);
    });
  }
});

test("the few points: two groups, five alone, five on the border", () => {
  const { groups, core } = groupsOf(FEW, 1.2, 4);
  assert.deepEqual([sizes(groups), alone(groups)], [[10, 9], 5]);
  assert.deepEqual(FEW.flatMap((_, i) => (groups[i] >= 0 && !core[i] ? [i + 1] : [])), [8, 9, 10, 11, 19]);
});

test("the shapes, at every radius of the slider", () => {
  const radii = Array.from({ length: 19 }, (_, i) => (i + 2) / 10), good = (shape: keyof typeof SHAPES, right: (groups: number[]) => boolean) => radii.filter((r) => right(groupsOf(SHAPES[shape].points, r, 5).groups));
  const ring = good("ring", (groups) => sizes(groups).join() === "110,50" && !alone(groups));
  assert.deepEqual([ring[0], ring.at(-1), ring.length], [1.4, 2, 7]);
  assert.deepEqual(good("noisy", (groups) => sizes(groups).length === 2 && sizes(groups)[1] >= 80), [0.9]);
  const { groups } = groupsOf(SHAPES.noisy.points, 0.9, 5);
  assert.deepEqual([alone(groups), sizes(groups).reduce((a, b) => a + b) - 160, new Set(groups.slice(0, 80)).size, new Set(groups.slice(80, 160)).size], [18, 7, 1, 1]);
  assert.equal(sizes(groupsOf(SHAPES.noisy.points, 0.9, 1).groups).length, 12);
});

test("crowded and sparse: no radius suits all three, HDBSCAN finds them", () => {
  const { points, made } = SHAPES.crowds, all = Array.from({ length: 23 }, (_, i) => (i + 2) / 10);
  const pieces = (groups: number[], own: number) => new Set(groups.filter((_, i) => made[i] === own));
  const whole = (groups: number[], own: number) => pieces(groups, own).size === 1 && !pieces(groups, own).has(-1);
  const look = all.map((r) => ({ r, groups: groupsOf(points, r, 5).groups }));
  const apart = look.filter(({ groups }) => whole(groups, 0) && whole(groups, 1) && groups[0] !== groups[60]).map(({ r }) => r), sparse = look.filter(({ groups }) => whole(groups, 2)).map(({ r }) => r);
  assert.deepEqual([apart[0], apart.at(-1), sparse[0]], [0.4, 1.4, 1.5]);
  const { groups } = hdbscan(points, 10);
  assert.deepEqual([sizes(groups), alone(groups), groups[0] !== groups[60], pieces(groups, 2).size], [[60, 60, 35], 5, true, 2]);
});

test("the earthquakes", () => {
  assert.deepEqual([QUAKES.length, Math.min(...YEARS), Math.max(...YEARS)], [1363, 1990, 2025]);
  const near = groupsOf(QUAKES, 15, 12).groups, all = portraits(near);
  assert.deepEqual([all.length, alone(near)], [10, 823]);
  assert.deepEqual(all.slice(0, 6).map(({ size, year }) => [size, year]), [[250, 1997], [65, 2012], [58, 1996], [47, 2003], [28, 2000], [25, 2002]]);
  for (const { size, year } of all.slice(0, 6)) for (const locale of ["it", "en"] as const) assert.match(textOf(locale), new RegExp(`\\| ${size} \\|[^|]+\\| ${year}`));
  const chain = [5, 10, 15, 20, 25, 30, 35, 40].map((r) => portraits(groupsOf(QUAKES, r, 12).groups)[0].size);
  assert.deepEqual([chain.at(-1), Math.max(...chain.slice(0, -1)) < 450], [474, true]);
  const every = hdbscan(QUAKES, 12).groups;
  assert.deepEqual([sizes(every).length, alone(every)], [21, 404]);
  said(["catena sola di 474", "i gruppi sono 21 e gli isolati scendono da 823 a 404"], ["single chain of 474", "there are 21 groups, and those alone go down from 823 to 404"]);
  // The company each one needs, against the lists of neighbours.
  const need = reach(FEW, 4);
  FEW.forEach((_, i) => assert.ok(nearOf(FEW, need[i])[i].length >= 4 && nearOf(FEW, need[i] - 1e-9)[i].length < 4));
});

test("the texts: costs and limits", () => {
  const n = QUAKES.length, company = (radius: number) => nearOf(QUAKES, radius).reduce((sum, near) => sum + near.length, 0) / n, first = (radius: number) => portraits(groupsOf(QUAKES, radius, 12).groups)[0].size;
  const near = company(15).toFixed(1), far = company(40).toFixed(0), lone = alone(groupsOf(QUAKES, 15, 12).groups);
  said(
    [`A 15 km ogni terremoto ne ha in media ${near}, lui compreso; a 40 km ne ha ${far}`, `${lone} terremoti su ${n}`, `un gruppo di ${first(15)} scosse, a 40 km una catena di ${first(40)}`],
    [`At 15 km each earthquake has ${near} on average, itself included; at 40 km it has ${far}`, `${lone} earthquakes out of ${n}`, `a group of ${first(15)} shocks, at 40 km a chain of ${first(40)}`],
  );
  assert.ok(textOf("it").includes(`${n} × ${n} = ${(n * n).toLocaleString("de")}`) && textOf("en").includes(`${n} × ${n} = ${(n * n).toLocaleString("en")}`));
});
