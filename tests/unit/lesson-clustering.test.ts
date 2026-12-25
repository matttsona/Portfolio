// The lesson "Quattro clustering, gli stessi dati": the stored answers made again with the code of the four lessons, the
// score against another way of counting, and the numbers in its two texts. (The groups were also compared with
// scikit-learn's: the same, but for ties in HDBSCAN and one mixture on the noisy strips, where neither gets above 0.08.)
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { test } from "node:test";
import { climbFast, cut, table } from "../../src/contents/learn/lessons/clustering-gerarchico/tree.ts";
import { hdbscan } from "../../src/contents/learn/lessons/dbscan/space.ts";
import { SCALED, SPECIES } from "../../src/contents/learn/lessons/misture-gaussiane/penguins.ts";
import { groupsOf as belongTo, kmeansBest, mixture } from "../../src/contents/learn/lessons/misture-gaussiane/plane.ts";
import { adjusted, pairs, rand } from "../../src/contents/learn/lessons/quattro-clustering/model.ts";
import { groupsOf, look, silhouette, two } from "../../src/contents/learn/lessons/quattro-clustering/results.ts";
import { AGAIN, METHODS, type Method } from "../../src/contents/learn/lessons/quattro-clustering/runs.ts";
import { ASKED, draws, SHAPES, type Point, type Shape } from "../../src/contents/learn/lessons/quattro-clustering/shapes.ts";

const folder = resolve(import.meta.dirname, "../../src/contents/learn/lessons/quattro-clustering");
const textOf = (locale: "it" | "en") => readFileSync(resolve(folder, `${locale}.mdx`), "utf-8").replace(/\r\n/g, "\n").replaceAll("\u00a0", " ").replaceAll("’", "'").replaceAll("−", "-").replace(/<\/?(En|Concept|Term)[^>]*>/g, "");
/** The Italian phrase is written with points: "0.132" is looked for as "0,132". */
function said(it: string[], en: string[]) {
  for (const [locale, phrases] of [["it", it.map((phrase) => phrase.replace(/(\d)\.(\d)/g, "$1,$2"))], ["en", en]] as const) {
    const text = textOf(locale);
    for (const phrase of phrases) assert.ok(text.includes(phrase), `${locale}.mdx does not say "${phrase}"`);
  }
}
const RUN: Record<Method, (points: Point[], k: number) => number[]> = {
  kmeans: (points, k) => kmeansBest(points, k, 30),
  ward: (points, k) => cut(climbFast(table(points), "ward"), k),
  hdbscan: (points) => hdbscan(points, 10).groups,
  mixture: (points, k) => belongTo(mixture(points, k).own),
};
const KIND = SPECIES.map((one) => "ACG".indexOf(one)), mean = (values: readonly number[]) => values.reduce((a, b) => a + b, 0) / values.length;
const SETS = { ...Object.fromEntries((Object.keys(SHAPES) as Shape[]).map((name) => [name, { ...SHAPES[name], k: ASKED[name] }])), penguins: { points: SCALED, made: KIND, k: 3 } } as Record<Shape | "penguins", { points: Point[]; made: number[]; k: number }>;

test("the stored groups are those of the four lessons", () => {
  for (const [name, { points, k }] of Object.entries(SETS)) for (const method of METHODS) assert.deepEqual(groupsOf(name as Shape, method), RUN[method](points, k), `${name} ${method}`);
});

test("the score, counted from a table instead of pair by pair", () => {
  const random = draws(3), choose2 = (n: number) => (n * (n - 1)) / 2;
  const counts = (keys: unknown[]) => [...keys.reduce((map: Map<unknown, number>, key) => map.set(key, (map.get(key) ?? 0) + 1), new Map<unknown, number>()).values()].reduce((sum, n) => sum + choose2(n), 0);
  const scores: number[] = [];
  for (let round = 0; round < 300; round++) {
    const a = Array.from({ length: 40 }, () => Math.floor(random() * 4)), b = Array.from({ length: 40 }, () => Math.floor(random() * 3));
    const both = counts(a.map((g, i) => `${g}/${b[i]}`)), inA = counts(a), inB = counts(b), all = choose2(40), chance = (inA * inB) / all;
    assert.deepEqual(pairs(a, b), { both, inA, inB, all });
    assert.ok(Math.abs(adjusted(a, b) - (both - chance) / ((inA + inB) / 2 - chance)) < 1e-12);
    scores.push(adjusted(a, b));
  }
  // At random: about 0.
  assert.ok(Math.abs(mean(scores)) < 0.01);
  assert.equal(adjusted([1, 1, 2, 2], [2, 2, 1, 1]), 1);
  assert.equal(adjusted([1, 1, 1], [4, 4, 4]), 1);
  const { both, inA, inB, all } = pairs();
  assert.deepEqual([both, inA, inB, all, (inA * inB) / all], [2, 6, 3, 15, 1.2]);
});

test("ten points and two cuts", () => {
  const truth = [1, 1, 1, 1, 2, 2, 2, 3, 3, 3], mine = truth.map((_, i) => 1 + Number(i >= 2) + Number(i >= 9));
  assert.deepEqual([pairs(truth, mine).all, Math.round(100 * rand(truth, mine)), two(adjusted(truth, mine))], [45, 51, 0.01]);
});

test("six sets of points, four methods", () => {
  const write = (value: number, comma: boolean) => String(two(value)).replace(".", comma ? "," : ".");
  const names = { it: ["Tondi", "Grande e piccolo", "Strisce", "Anello", "Con disturbo", "Niente"], en: ["Round", "Large and small", "Strips", "Ring", "With noise", "Nothing"] };
  (Object.keys(SHAPES) as Shape[]).forEach((shape, i) => {
    const { rows } = look(shape);
    for (const locale of ["it", "en"] as const) assert.ok(textOf(locale).includes(`| ${names[locale][i]} | ${rows.map(({ score }) => write(score, locale === "it")).join(" | ")} |`), `${locale} ${shape}`);
  });
  const nobody = (Object.keys(SHAPES) as Shape[]).filter((shape) => look(shape).rows.every(({ score }) => score < 0.5));
  assert.deepEqual(nobody, ["ring", "noisy", "empty"]);
  const nothing = groupsOf("empty", "hdbscan");
  assert.deepEqual([nothing.filter((g) => g < 0).length, new Set(nothing).size - 1], [99, 2]);
  said(["lascia isolati 99 punti"], ["leaves 99 points alone"]);
});

test("the silhouette prefers k-means to the truth on the strips and on the ring", () => {
  const gaps = (["round", "sizes", "strips", "ring"] as const).map((shape) => ({ shape, truth: look(shape).truth, kmeans: look(shape).rows[0].silhouette }));
  assert.deepEqual(gaps.filter(({ truth, kmeans }) => kmeans > truth + 0.2).map(({ shape, truth, kmeans }) => [shape, two(kmeans), two(truth)]), [["strips", 0.52, 0.25], ["ring", 0.34, 0.08]]);
  // By hand: two pairs, 1 apart inside and about 10 apart between them.
  assert.ok(Math.abs(silhouette([{ x: 0, y: 0 }, { x: 0, y: 1 }, { x: 10, y: 0 }, { x: 10, y: 1 }], [0, 0, 1, 1]) - (1 - 1 / ((10 + Math.sqrt(101)) / 2))) < 1e-12);
  said(["0.52 a k-means", "e 0.25 ai gruppi veri", "0.34 contro 0.08"], ["0.52 to k-means", "and 0.25 to the true groups", "0.34 against 0.08"]);
});

test("the penguins", () => {
  const rows = METHODS.map((method) => {
    const groups = groupsOf("penguins", method), own = [...new Set(groups)].filter((g) => g >= 0);
    return [two(adjusted(KIND, groups)), own.reduce((sum, g) => sum + Math.max(...[0, 1, 2].map((kind) => groups.filter((mine, i) => mine === g && KIND[i] === kind).length)), 0), groups.filter((g) => g < 0).length];
  });
  assert.deepEqual(rows, [[0.89, 327, 0], [0.89, 328, 0], [0.62, 258, 78], [0.86, 325, 0]]);
  said(["| K-means | 0.89 | 327 su 342 |", "| Gerarchico | 0.89 | 328 su 342 |", "| Campane | 0.86 | 325 su 342 |", "| HDBSCAN | 0.62 | 258, più 78 isolati |"], ["| K-means | 0.89 | 327 of 342 |", "| Hierarchical | 0.89 | 328 of 342 |", "| Bells | 0.86 | 325 of 342 |", "| HDBSCAN | 0.62 | 258, plus 78 alone |"]);
});

test("again on 80% of the points: the first draws made again, and the means", () => {
  for (const name of ["penguins", "strips", "empty"] as const) {
    const { points, made, k } = SETS[name];
    for (const method of METHODS) {
      const full = groupsOf(name, method), random = draws(11);
      for (let draw = 0; draw < 3; draw++) {
        const keep = points.map((_, i) => ({ i, ticket: random() })).sort((a, b) => a.ticket - b.ticket).slice(0, Math.round(points.length * 0.8)).map(({ i }) => i).sort((a, b) => a - b);
        const groups = RUN[method](keep.map((i) => points[i]), k);
        assert.deepEqual([two(adjusted(keep.map((i) => full[i]), groups)), two(adjusted(keep.map((i) => made[i]), groups))], [AGAIN[name][method].same[draw], AGAIN[name][method].right[draw]], `${name} ${method} ${draw}`);
      }
    }
  }
  const row = (name: keyof typeof AGAIN, method: Method) => [two(mean(AGAIN[name][method].same)), two(mean(AGAIN[name][method].right))];
  assert.deepEqual(METHODS.map((method) => row("penguins", method)), [[1, 0.89], [0.87, 0.79], [0.82, 0.62], [0.98, 0.86]]);
  assert.deepEqual([row("strips", "kmeans"), row("empty", "kmeans"), Math.min(...AGAIN.penguins.ward.same)], [[0.96, 0], [0.92, 0], 0.73]);
  said(["| K-means | 1 | 0.89 |", "| Campane | 0.98 | 0.86 |", "| Gerarchico | 0.87 | 0.79 |", "| HDBSCAN | 0.82 | 0.62 |", "scende a 0.73", "0.96 con sé stesso, 0 con"], ["| K-means | 1 | 0.89 |", "| Bells | 0.98 | 0.86 |", "| Hierarchical | 0.87 | 0.79 |", "| HDBSCAN | 0.82 | 0.62 |", "drops to 0.73", "0.96 with itself, 0 with"]);
});

test("the texts: costs and limits", () => {
  const between = (name: Shape, a: Method, b: Method) => adjusted(groupsOf(name, a), groupsOf(name, b)), sets = Object.keys(SETS).length, again = Object.keys(AGAIN).length, draws = AGAIN.penguins.ward.same.length;
  const couples = METHODS.flatMap((a, i) => METHODS.slice(i + 1).map((b) => [a, b] as const)), penguins = "penguins" as Shape, asked = couples.filter((couple) => !couple.includes("hdbscan"));
  const most = two(Math.max(...couples.map(([a, b]) => between("empty", a, b)))), ring = two(between("ring", "ward", "mixture"));
  assert.ok(asked.length === 3 && asked.every(([a, b]) => between(penguins, a, b) > 0.9));
  assert.ok((["ward", "mixture"] as const).every((method) => adjusted(SETS.ring.made, groupsOf("ring", method)) < 0));
  // The points HDBSCAN puts in a group, and the score of two methods on those alone.
  const kept = groupsOf(penguins, "hdbscan").flatMap((group, i) => (group >= 0 ? [i] : [])), alone = (method: Method) => two(adjusted(kept.map((i) => KIND[i]), kept.map((i) => groupsOf(penguins, method)[i])));
  assert.equal(alone("hdbscan"), alone("kmeans"));
  const [steady, shaky] = [Math.min(...AGAIN.penguins.kmeans.same), Math.min(...AGAIN.penguins.ward.same)], n = SCALED.length, all = (n * (n - 1)) / 2;
  said(
    [`${sets} insiemi per ${METHODS.length} metodi sono ${sets * METHODS.length} divisioni`, `${again} × ${draws} × ${METHODS.length} = ${again * draws * METHODS.length}`, `non scende mai sotto ${steady} e il secondo arriva a ${shaky}`, `nessuna coppia di metodi supera ${most}`, `d'accordo a ${ring}`, `Sui soli ${kept.length} che ha messo in un gruppo prenderebbe ${alone("hdbscan")}`, "la silhouette dà 0.52 a k-means e 0.25 alla verità"],
    [`${sets} sets for ${METHODS.length} methods make ${sets * METHODS.length} divisions`, `${again} × ${draws} × ${METHODS.length} = ${again * draws * METHODS.length}`, `never drops below ${steady}, and the second goes down to ${shaky}`, `no two methods get past ${most}`, `agree at ${ring}`, `On just the ${kept.length} it did put in a group it would get ${alone("hdbscan")}`, "the silhouette gives 0.52 to k-means and 0.25 to the truth"],
  );
  assert.ok(textOf("it").includes(`per i pinguini ${all.toLocaleString("de")}`) && textOf("en").includes(`${all.toLocaleString("en")} for the penguins`));
});
