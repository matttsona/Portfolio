// tests/unit/learn-index.test.ts
// The numbers behind the index: the search and the filters, where the map is looked at from, the sphere of words.
import assert from "node:assert/strict";
import { test } from "node:test";
import { isIdle, matches, type Entry, type Wanted } from "../../src/scripts/learn/filter.ts";
import { CLOSEST, facing, fit, namesWithRoom, reveal, spots, turned, within, zoom } from "../../src/scripts/learn/map/geometry.ts";
import { stateOf } from "../../src/scripts/learn/progress-store.ts";

const entry: Entry = { course: "ai-simbolica", state: "started", text: "Cercare una strada Come una macchina trova la via più corta Finding a way", words: ["A* A*", "Algoritmo di Dijkstra Dijkstra’s algorithm", "K-means++ K-means++", "Curva d’apprendimento Learning curve"] };
const search = (text: string, more: Partial<Wanted> = {}) => matches({ text, courses: [], states: [], ...more }, entry);

test("search: titles, summaries and words, whatever the capitals, accents and signs", () => {
  for (const text of ["", "  ", "strada", "STRADA cerc", "piu corta", "finding"]) assert.deepEqual(search(text), [], text);
  assert.deepEqual(search("a*"), [0]);
  assert.deepEqual(search("dijkstra"), [1]);
  for (const text of ["k-means", "k means", "kmeans", "K‑MEANS++"]) assert.deepEqual(search(text), [2], text);
  assert.deepEqual(search("d'apprendimento"), [3]);
  // Some of it in the title, the rest in a word.
  assert.deepEqual(search("strada dijkstra"), []);
  for (const text of ["trada", "b*", "strada verde", "a**"]) assert.equal(search(text), null, text);
});

test("filters: any of a kind, and all the kinds together", () => {
  assert.deepEqual(search("", { courses: ["ai-simbolica", "nlp"] }), []);
  assert.equal(search("", { courses: ["nlp"] }), null);
  assert.deepEqual(search("", { states: ["seen", "started"] }), []);
  assert.equal(search("strada", { states: ["seen"] }), null);
  assert.equal(matches({ text: "", courses: [], states: ["todo"] }, { ...entry, state: null }), null);
  assert.ok(isIdle({ text: " ", courses: [], states: [] }) && !isIdle({ text: "a", courses: [], states: [] }));
});

test("the state of a lesson, as the index says it", () => {
  const solved = { a: { version: 1, of: 2, right: ["x"] }, b: { version: 1, of: 1, right: ["x"] } };
  assert.deepEqual(["a", "b", "c", "d"].map((id) => stateOf({ c: 1, b: 1 }, solved, id, 1)), ["started", "completed", "seen", "todo"]);
  assert.equal(stateOf({ a: 1 }, solved, "a", 1), "seen");
  assert.equal(stateOf({ c: 1 }, solved, "c", 2), "todo");
});

const map = { width: 1000, height: 600 }, stage = { width: 700, height: 500 };
test("the whole map fits, zooming keeps the point under the pointer, and the map cannot be lost", () => {
  const all = fit(map, stage);
  assert.ok(all.x >= 0 && all.y >= 0 && all.x + map.width * all.k <= stage.width && all.y + map.height * all.k <= stage.height);
  const at = { x: 300, y: 250 }, near = zoom(all, 2, at, map, stage), under = (view: typeof all) => [(at.x - view.x) / view.k, (at.y - view.y) / view.k];
  under(near).forEach((value, i) => assert.ok(Math.abs(value - under(all)[i]) < 1e-6));
  assert.equal(zoom(near, 100, at, map, stage).k, CLOSEST);
  assert.equal(zoom(near, 0.001, at, map, stage).k, all.k);
  const lost = within({ k: 1, x: 5000, y: -5000 }, map, stage);
  assert.deepEqual([lost.x, lost.y], [350, 250 - 600]);
});

test("a lesson out of sight comes in by the shortest way, one in sight does not move the map", () => {
  const view = { k: 1, x: 0, y: 0 }, margin = { x: 50, y: 50 };
  assert.deepEqual(reveal(view, { x: 300, y: 200 }, stage, margin), view);
  assert.deepEqual(reveal(view, { x: 900, y: 10 }, stage, margin), { k: 1, x: 650 - 900, y: 40 });
});

test("names: the first in order has the room, never on another's mark", () => {
  const box = (left: number, top: number, width = 100, height = 20) => ({ left, top, right: left + width, bottom: top + height });
  const names = [box(0, 20), box(50, 25), box(300, 20)], marks = [box(40, 0, 20), box(90, 0, 20), box(340, 25, 5, 5)];
  assert.deepEqual([...namesWithRoom(names, [marks[0], marks[1], box(340, 0, 20)], [1, 0, 2])], [1, 2]);
  assert.deepEqual([...namesWithRoom(names, [marks[2], box(900, 0), box(900, 0)], [2])], []);
});

test("the sphere: words apart from each other, and any of them can come in front", () => {
  for (const n of [1, 2, 7, 17]) {
    const all = spots(n);
    for (const [i, a] of all.entries()) {
      assert.ok(Math.abs(Math.hypot(a.x, a.y, a.z) - 1) < 1e-9);
      for (const b of all.slice(i + 1)) assert.ok(Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z) > 1.6 / Math.sqrt(n), `${n}`);
      const now = { yaw: 7, pitch: 0.4 }, to = facing(a, now), front = turned(a, to);
      assert.ok(Math.hypot(front.x, front.y, front.z - 1) < 1e-9);
      assert.ok(Math.abs(to.yaw - now.yaw) <= Math.PI + 1e-9);
    }
  }
});
