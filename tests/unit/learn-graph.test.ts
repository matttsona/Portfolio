// tests/unit/learn-graph.test.ts
// The map of the course: what ties the lessons, where they stand, what the report for whoever writes them says.
import assert from "node:assert/strict";
import { test } from "node:test";
import { buildCatalogue } from "../../src/contents/learn/catalogue.ts";
import { buildGraph, INKS, markOf, SHAPES, type LearnGraph } from "../../src/contents/learn/graph.ts";
import { placeNodes, ROOM, TALL, WIDE } from "../../src/contents/learn/graph-layout.ts";
import { missingLinks, toGraphify } from "../../src/contents/learn/graph-report.ts";
import { readCourse } from "../../scripts/learn-files.mjs";
import { concept, edit, lesson, list, sample, setText, texts } from "./learn-helpers.ts";

const graphOf = (raw = sample(), drafts = true) => buildGraph(buildCatalogue(raw, { drafts }));
const link = ({ links }: LearnGraph, a: string, b: string) => links.find(({ from, to }) => (from === a && to === b) || (from === b && to === a));

test("two lessons are tied when one needs, continues or names the other, and only then", () => {
  const graph = graphOf();
  assert.deepEqual(graph.nodes.map(({ lesson }) => lesson.id), ["model", "error", "tree", "image", "cnn", "smoothing", "series-cnn"]);
  assert.deepEqual({ ...link(graph, "model", "error") }, { from: "model", to: "error", needed: "model", ancestor: null, words: [], weight: 2, main: true });
  // error names "split", which the tree explains; the tree grew out of the model.
  assert.deepEqual(link(graph, "error", "tree")!.words.map(({ id }) => id), ["split"]);
  assert.equal(link(graph, "model", "tree")!.ancestor, "model");
  // Everything at once: more in common, a stronger tie.
  const strong = link(graph, "cnn", "series-cnn")!;
  assert.deepEqual([strong.ancestor, strong.words.map(({ id }) => id), strong.weight], ["cnn", ["kernel"], 4]);
  assert.equal(link(graph, "model", "image"), undefined);
  assert.equal(new Set(graph.links.map(({ from, to }) => [from, to].sort().join())).size, graph.links.length);
});

test("a new lesson finds its place by itself, and its words are on its sphere", () => {
  const raw = sample();
  raw.lessons.push(lesson("forest", { needs: ["model"], explains: ["bagging"] }));
  raw.concepts.push(concept("bagging", "forest"));
  raw.files.push(...texts("forest", '## Uno\n\nUn <Concept id="kernel" />.\n', ["bagging"]));
  edit(raw, "courses", "base", { lessons: ["model", "error", "tree", "forest"] });
  setText(raw, "image", "it.mdx", '## Uno\n\n<Concept id="bagging" />\n');
  setText(raw, "image", "en.mdx", '## Uno\n\n<Concept id="bagging" />\n');
  list(raw, "base/forest");
  const graph = graphOf(raw), node = graph.nodes.find(({ lesson }) => lesson.id === "forest")!;
  assert.deepEqual(node.words.map(({ id, usedBy }) => [id, usedBy]), [["bagging", ["image"]], ["word", []]]);
  assert.equal(node.course.id, "base");
  assert.ok(link(graph, "forest", "model") && link(graph, "forest", "cnn") && link(graph, "forest", "image"));
});

test("a draft out of sight is not on the map, nor are its links", () => {
  const raw = sample();
  edit(raw, "lessons", "series-cnn", { status: "draft" });
  raw.published!.body = raw.published!.body.replace("/learn/ai/series/series-cnn\n", "");
  const graph = graphOf(raw, false);
  assert.ok(!graph.nodes.some(({ lesson }) => lesson.id === "series-cnn"));
  assert.ok(!graph.links.some(({ from, to }) => from === "series-cnn" || to === "series-cnn"));
  assert.ok(graph.nodes.every(({ words }) => words.every(({ usedBy }) => !usedBy.includes("series-cnn"))));
});

test("no two courses have the same mark, and one more does not repaint the others", () => {
  const marks = Array.from({ length: INKS * SHAPES }, (_, i) => markOf(i + 1));
  assert.equal(new Set(marks.map(({ ink, shape }) => `${ink} ${shape}`)).size, marks.length);
  assert.equal(new Set(marks.slice(0, INKS).map(({ ink }) => ink)).size, INKS);
  assert.deepEqual(graphOf().courses.map(({ id, ink }) => [id, ink]), [["base", 0], ["vision", 1], ["series", 2]]);
});

for (const count of [1, 2, 20, 90]) test(`${count} lessons: names never one on the other, always the same map`, () => {
  const groups = Array.from({ length: count }, (_, i) => Math.floor(i / 9)), ties = groups.slice(1).map((_, i) => ({ from: Math.floor(i / 2), to: i + 1, weight: 3, main: true }));
  for (const wide of [WIDE, TALL]) {
    const { places, width, height } = placeNodes(groups, ties, wide);
    assert.deepEqual(placeNodes(groups, ties, wide).places, places);
    for (const [i, a] of places.entries()) {
      assert.ok(a.x >= ROOM.width / 2 && a.x <= width - ROOM.width / 2 && a.y >= ROOM.height / 2 && a.y <= height - ROOM.height / 2);
      for (const b of places.slice(i + 1)) assert.ok(Math.abs(a.x - b.x) >= ROOM.width - 1 || Math.abs(a.y - b.y) >= ROOM.height - 1, `${JSON.stringify(a)} ${JSON.stringify(b)}`);
    }
    if (count === 90) assert.ok(wide > 1 ? width > height : height > width, `${width} × ${height}`);
  }
});

test("the report names the words said without a link, not those in code or already linked", () => {
  const raw = sample();
  setText(raw, "image", "it.mdx", "## Uno\n\nUn kernel, e un Kernel. Un kernels no.\n\n```py\nsplit = 1\n```\n");
  setText(raw, "smoothing", "it.mdx", '## Uno\n\n<Concept id="kernel">kernel</Concept>, poi kernel.\n');
  setText(raw, "smoothing", "en.mdx", '## Uno\n\n<Concept id="kernel">kernel</Concept>\n');
  assert.deepEqual(missingLinks(raw, graphOf(raw)).filter(({ lesson }) => ["image", "smoothing"].includes(lesson)), [{ lesson: "image", words: [{ id: "kernel", home: "cnn", times: 2 }] }]);
});

test("graphify's graph: every edge joins two nodes, no id twice", () => {
  const { nodes, links } = toGraphify(graphOf()), ids = new Set(nodes.map(({ id }) => id));
  assert.equal(ids.size, nodes.length);
  assert.ok(links.length && links.every(({ source, target }) => ids.has(source) && ids.has(target)));
  assert.ok(links.some(({ source, target, relation }) => source === "lesson:series-cnn" && target === "word:cnn/kernel" && relation === "uses"));
});

test("the course as it is: every lesson is tied to another, with a line in sight", () => {
  const graph = graphOf(readCourse());
  for (const { lesson } of graph.nodes) assert.ok(graph.links.some(({ from, to, main }) => main && (from === lesson.id || to === lesson.id)), lesson.id);
  const a = graph.nodes.find(({ lesson }) => lesson.id === "k-means")!;
  assert.ok(a.words.find(({ id }) => id === "silhouette")!.usedBy.includes("quattro-clustering"));
});
