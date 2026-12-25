// tests/unit/lesson-ricerca.test.ts
// The lesson "Cercare una strada": its search against plain counts that know nothing of it (every road tried one by one,
// distances relaxed until nothing changes), and the numbers in its two texts against the code.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { test } from "node:test";
import { exitsOf, GOAL, LENGTHS, PLACES, ROADS, shortest, START, straight } from "../../src/contents/learn/lessons/ricerca/map.ts";
import { METHODS, resultOf, search, type Exit, type Method } from "../../src/contents/learn/lessons/ricerca/model.ts";
import { layers, moves, ORDERED, tilesAway } from "../../src/contents/learn/lessons/ricerca/puzzle.ts";
import { CROSSINGS, flight, MARKS, STREETS, streetsFrom } from "../../src/contents/learn/lessons/ricerca/town.ts";

type Link = [a: number, b: number, length: number];
const small: Link[] = ROADS.map(([a, b], i) => [a, b, LENGTHS[i]]);
const town: Link[] = STREETS.map(({ a, b, length }) => [a, b, length]);
const find = (method: Method, { start = START, goal = GOAL, lengths = LENGTHS as readonly number[], weight = 1 } = {}) => resultOf(search(exitsOf(lengths), (place) => straight(place, goal), start, goal, method, weight));

// ---- The simpler calculations ----
/** Distances from a place: every link tried again and again until nothing gets shorter. */
function distances(n: number, links: Link[], from: number): number[] {
  const far = Array<number>(n).fill(Infinity);
  far[from] = 0;
  for (let again = true; again; ) {
    again = false;
    for (const [a, b, length] of links) for (const [x, y] of [[a, b], [b, a]]) if (far[x] + length < far[y]) {
      far[y] = far[x] + length;
      again = true;
    }
  }
  return far;
}
/** Every road between two places that never passes twice from the same one. */
function* roads(links: Link[], at: number, goal: number, seen = [at], length = 0): Generator<{ road: number[]; length: number }> {
  if (at === goal) return yield { road: seen, length };
  for (const [a, b, more] of links) {
    const to = a === at ? b : b === at ? a : -1;
    if (to >= 0 && !seen.includes(to)) yield* roads(links, to, goal, [...seen, to], length + more);
  }
}
const lengthOf = (links: Link[], road: number[]) => road.slice(1).reduce((sum, to, i) => sum + links.find(([a, b]) => (a === road[i] && b === to) || (b === road[i] && a === to))![2], 0);

test("what each method guarantees, between any two places of the small map", () => {
  for (const start of PLACES.keys()) for (const goal of PLACES.keys()) {
    if (start === goal) continue;
    const all = [...roads(small, start, goal)], best = Math.min(...all.map(({ length }) => length)), fewest = Math.min(...all.map(({ road }) => road.length));
    for (const method of METHODS) {
      const { road, length } = find(method, { start, goal });
      assert.deepEqual([road[0], road.at(-1), new Set(road).size], [start, goal, road.length]);
      assert.equal(length, lengthOf(small, road));
      if (method === "cost" || method === "astar") assert.equal(length, best, `${method} ${start} ${goal}`);
      if (method === "breadth") assert.equal(road.length, fewest);
    }
    for (const weight of [2, 3, 4]) assert.ok(find("astar", { start, goal, weight }).length <= weight * best);
    assert.ok(find("astar", { start, goal }).looked <= find("cost", { start, goal }).looked);
    assert.deepEqual(find("astar", { start, goal, weight: 0 }), find("cost", { start, goal }));
  }
});

test("the straight line never exceeds the truth, nor drops by more than the road walked", () => {
  for (const goal of PLACES.keys()) {
    const far = distances(PLACES.length, small, goal);
    PLACES.forEach((_, i) => assert.ok(straight(i, goal) <= far[i]));
    ROADS.forEach(([a, b], i) => assert.ok(Math.abs(straight(a, goal) - straight(b, goal)) <= shortest[i] && shortest[i] <= LENGTHS[i]));
  }
  for (const goal of Object.values(MARKS)) for (const [a, b, length] of town) assert.ok(Math.abs(flight(a, goal) - flight(b, goal)) <= length);
});

test("a map with nothing open to the goal says so", () => {
  const closed = LENGTHS.map((length, i) => (ROADS[i].includes(GOAL) ? 0 : length));
  for (const method of METHODS) assert.deepEqual(find(method, { lengths: closed }).road, []);
  assert.equal([...search(exitsOf(closed), () => 0, START, GOAL, "cost")].at(-1)!.kind, "empty");
});

test("an admissible estimate that is not consistent: 6 km instead of 5, unless places are opened again", () => {
  const links: Link[] = [[0, 1, 1], [0, 2, 3], [1, 2, 1], [2, 3, 3]], guess = [0, 4, 0, 0];
  const exits = (place: number): Exit[] => links.flatMap(([a, b, length]) => (a === place ? [{ to: b, length }] : b === place ? [{ to: a, length }] : []));
  const far = distances(4, links, 3);
  assert.deepEqual([far[0], guess.every((h, i) => h <= far[i])], [5, true]);
  assert.deepEqual(resultOf(search(exits, (place) => guess[place], 0, 3, "astar")).length, 6);
  // Opened again: any list, taken by the lowest sum, where a shorter road always counts.
  const g = [0, Infinity, Infinity, Infinity], open = new Set([0]);
  for (;;) {
    const now = [...open].sort((a, b) => g[a] + guess[a] - g[b] - guess[b])[0];
    if (now === 3) break;
    open.delete(now);
    for (const { to, length } of exits(now)) if (g[now] + length < g[to]) {
      g[to] = g[now] + length;
      open.add(to);
    }
  }
  assert.equal(g[3], 5);
});

test("Lucca: a connected net, and the same distances as the plain count between all its landmarks", () => {
  assert.deepEqual([CROSSINGS.length, STREETS.length], [472, 658]);
  const marks = Object.values(MARKS);
  for (const start of marks) {
    const far = distances(CROSSINGS.length, town, start);
    assert.ok(far.every(Number.isFinite));
    for (const goal of marks) if (goal !== start) {
      const run = (method: Method) => resultOf(search(streetsFrom, (place) => flight(place, goal), start, goal, method));
      const [cost, astar] = [run("cost"), run("astar")];
      assert.deepEqual([cost.length, astar.length], [far[goal], far[goal]]);
      assert.ok(astar.looked < cost.looked);
    }
  }
});

// ---- The eight tiles ----
/** A* on the puzzle, with its list in heaps by sum (the lesson's own list is too slow for so many). */
function looked(start: string, estimate: (position: string) => number): number {
  const g = new Map([[start, 0]]), done = new Set<string>(), heaps: string[][] = [];
  const put = (position: string, sum: number) => (heaps[sum] ??= []).push(position);
  put(start, estimate(start));
  for (let sum = 0; ; sum++) for (let i = 0; i < (heaps[sum]?.length ?? 0); i++) {
    const position = heaps[sum][i], walked = g.get(position)!;
    if (done.has(position) || walked + estimate(position) !== sum) continue;
    done.add(position);
    if (position === ORDERED) return done.size;
    for (const next of moves(position)) if (walked + 1 < (g.get(next) ?? Infinity)) {
      g.set(next, walked + 1);
      put(next, walked + 1 + estimate(next));
    }
  }
}

// ---- The texts ----
const folder = resolve(import.meta.dirname, "../../src/contents/learn/lessons/ricerca");
const textOf = (locale: "it" | "en") => readFileSync(resolve(folder, `${locale}.mdx`), "utf-8").replace(/\r\n/g, "\n");
function said(it: string[], en: string[]) {
  for (const [locale, phrases] of [["it", it], ["en", en]] as const) for (const phrase of phrases) assert.ok(textOf(locale).includes(phrase), `${locale}.mdx does not say "${phrase}"`);
}

test("the texts: the numbers of the small map", () => {
  const [depth, breadth, cost, greedy, astar] = METHODS.map((method) => find(method));
  assert.deepEqual([depth, breadth, cost, greedy, astar].map(({ length, looked }) => [length, looked]), [[29, 6], [23, 10], [17, 9], [25, 5], [17, 6]]);
  assert.deepEqual([PLACES.length, ROADS.length, breadth.road.length - 1, cost.road.length - 1], [10, 15, 4, 4]);
  said(["dieci posti, quindici strade", "dopo 6 posti, ma con una strada di 29 km", "tutti e 10 i posti e trova una strada di 23 km", "Dijkstra guarda 9 posti su 10", "guarda 5 posti soltanto", "una strada di 25 km. A\\* ne guarda 6 e trova quella da 17", "con 3 posti in meno"],
    ["ten places, fifteen roads", "after 6 places, but by a road of 29 km", "all 10 places and finds a road of 23 km", "Dijkstra looks at 9 places out of 10", "looks at only 5 places", "a road of 25 km. A\\* looks at 6 and finds the one of 17", "with 3 places fewer"]);
  assert.deepEqual(cost.road.map((i) => PLACES[i].name.it), ["Borgo", "Fonte", "Pozzo", "Ponte", "Rifugio"]);
  // Dijkstra, when Bridge is looked at: the Hut in the list with 17, Lake before it with 16, Pass never taken.
  const steps = [...search(exitsOf(LENGTHS), () => 0, START, GOAL, "cost")].map((step) => structuredClone(step));
  const bridge = structuredClone([...function* () { for (const step of search(exitsOf(LENGTHS), () => 0, START, GOAL, "cost")) yield structuredClone(step); }()].find(({ kind, now }) => kind === "found" && now.place === 3)!);
  assert.deepEqual(bridge.list.map(({ place, g }) => [place, g]), [[9, 16], [1, 17], [5, 18]]);
  assert.ok(!steps.some(({ kind, now }) => kind === "taken" && now.place === 5));
  assert.equal(LENGTHS[ROADS.findIndex(([a, b]) => a === 1 && b === 9)], 7);
  // The inflated estimate.
  assert.deepEqual([0, 1, 2, 3, 4].map((weight) => find("astar", { weight }).length), [17, 17, 17, 25, 25]);
  assert.equal(find("astar", { weight: 2 }).looked, astar.looked - 1);
  assert.deepEqual([8 + 3 * straight(7, GOAL), 13 + 3 * straight(6, GOAL)], [32, 31]);
  // Without Spring–Tower the greedy search finds the shortest road.
  const without = LENGTHS.map((length, i) => (ROADS[i].join() === "4,6" ? 0 : length));
  assert.equal(find("greedy", { lengths: without }).length, find("cost", { lengths: without }).length);
});

test("the texts: how the roads grow", () => {
  assert.deepEqual([3 ** 4, 3 ** 5, 3 ** 10, 3 ** 20], [81, 243, 59049, 3486784401]);
  const all = layers(), sizes = all.map((layer) => layer.length);
  // OEIS A089473, read on 2026-12-23.
  assert.deepEqual(sizes, [1, 2, 4, 8, 16, 20, 39, 62, 116, 152, 286, 396, 748, 1024, 1893, 2512, 4485, 5638, 9529, 10878, 16993, 17110, 23952, 20224, 24047, 15578, 14560, 6274, 3910, 760, 221, 2]);
  const total = (depth: number) => sizes.slice(0, depth + 1).reduce((a, b) => a + b, 0);
  const row = (depth: number, locale: string) => `| ${[depth, sizes[depth], total(depth)].map((n) => (n > 9999 ? n.toLocaleString(locale) : n)).join(" | ")} |`;
  said([5, 10, 20, 31].map((depth) => row(depth, "it")), [5, 10, 20, 31].map((depth) => row(depth, "en")));
  const wrong = (position: string) => [...position].filter((tile, i) => tile !== "0" && Number(tile) !== i + 1).length;
  all.forEach((layer, depth) => layer.forEach((position) => assert.ok(wrong(position) <= tilesAway(position) && tilesAway(position) <= depth)));
  const [none, tiles, steps] = [() => 0, wrong, tilesAway].map((estimate) => looked(all.at(-1)![0], estimate));
  assert.deepEqual([none, Math.round(tiles / 1000), Math.round(steps / 1000)], [181440, 144, 20]);
});

test("the texts: Lucca's table", () => {
  const [start, goal] = [MARKS["porta-san-donato"], MARKS["porta-elisa"]];
  const results = METHODS.map((method) => resultOf(search(streetsFrom, (place) => flight(place, goal), start, goal, method)));
  const names = { it: ["In profondità", "In ampiezza", "Dijkstra", "<En>Greedy</En>", "A\\*"], en: ["Depth first", "Breadth first", "Dijkstra", "Greedy", "A\\*"] };
  const table = (locale: "it" | "en") => results.map(({ length, looked }, i) => `| ${names[locale][i]} | ${length} | ${looked} |`);
  said(table("it"), table("en"));
  assert.equal(results[1].road.length - 1, 19);
  assert.deepEqual([results[3].length - results[2].length, results[1].length - results[2].length, flight(start, goal)], [132, 757, 1422]);
  assert.ok(results[4].looked < results[2].looked / 2);
  said(["19, ma lunghi", "1422 metri contro 1762", "132 metri in più", "757 in più"], ["19, but long", "1422 metres against a true 1762", "132 metres more", "757 more"]);
});

test("the texts: costs and limits", () => {
  const [start, goal] = [MARKS["porta-san-donato"], MARKS["porta-elisa"]];
  /** A search in Lucca, with the ways out it has looked at. */
  const across = (method: Method, weight = 1) => {
    let ways = 0;
    const exits = (place: number) => {
      ways += streetsFrom(place).length;
      return streetsFrom(place);
    };
    const result = resultOf(search(exits, (place) => flight(place, goal), start, goal, method, weight));
    return { ...result, ways };
  };
  const [breadth, cost, greedy, astar, hasty] = [across("breadth"), across("cost"), across("greedy"), across("astar"), across("astar", 3)];
  // Each stretch is looked at from its two ends, once each at most.
  assert.ok(METHODS.every((method) => across(method).ways <= 2 * STREETS.length));
  assert.ok(hasty.length <= 3 * cost.length);
  const halvings = Math.log2(CROSSINGS.length).toFixed(0);

  // A step that earns something: from A (0) to B (1) for 2, or to C (2) for 3 and then -2. Boost's documentation, read
  // on 2026-12-24: Dijkstra for weights that are not negative, Bellman and Ford's algorithm for the others.
  const prices: Exit[][] = [[{ to: 1, length: 2 }, { to: 2, length: 3 }], [], [{ to: 1, length: -2 }]];
  assert.equal(resultOf(search((place) => prices[place], () => 0, 0, 1, "cost")).length, 2);
  assert.equal(3 - 2, 1);
  assert.deepEqual([find("astar", { weight: 3 }).length, find("astar").length], [25, 17]);

  said(
    [`in ampiezza, ${breadth.looked} incroci e ${breadth.ways} uscite`, `con al massimo ${cost.widest} posti in lista`, `a Lucca ${greedy.looked} e ${astar.looked} incroci, invece di ${cost.looked}`, `il logaritmo di ${CROSSINGS.length} è circa ${halvings}`, `${cost.looked} incroci su ${CROSSINGS.length}`, `a Lucca sono ${hasty.length} metri invece di ${cost.length}, ma bastano ${hasty.looked} incroci`,
      `${breadth.length} metri invece di ${cost.length}`, "dopo 25 km invece di 17"],
    [`breadth first, ${breadth.looked} crossings and ${breadth.ways} ways out`, `with ${cost.widest} places in the list at most`, `in Lucca ${greedy.looked} and ${astar.looked} crossings, instead of ${cost.looked}`, `the logarithm of ${CROSSINGS.length} is about ${halvings}`, `${cost.looked} crossings out of ${CROSSINGS.length}`, `in Lucca it is ${hasty.length} metres instead of ${cost.length}, but ${hasty.looked} crossings are enough`,
      `${breadth.length} metres instead of ${cost.length}`, "after 25 km instead of 17"],
  );
});

test("the texts: the Python example has the lesson's map, and its printed results", () => {
  for (const locale of ["it", "en"] as const) {
    const python = /```python\n([\s\S]*?)```/.exec(textOf(locale))![1], name = (i: number) => PLACES[i].name[locale];
    PLACES.forEach(({ x, y }, i) => assert.ok(python.includes(`"${name(i)}": (${x}, ${y})`)));
    ROADS.forEach(([a, b], i) => assert.ok(python.includes(`("${name(a)}", "${name(b)}", ${LENGTHS[i]})`)));
    assert.ok(python.includes(`# [${find("astar").road.map((i) => `'${name(i)}'`).join(", ")}]`) && python.includes("# 17"));
  }
});
