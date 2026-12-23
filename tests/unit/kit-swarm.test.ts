// tests/unit/kit-swarm.test.ts
import assert from "node:assert/strict";
import { test } from "node:test";
import { pile } from "../../src/scripts/learn/kit/swarm.ts";

test("equal values pile up, distant ones stay on the first row", () => {
  assert.deepEqual(pile([5, 1, 5, 9, 5], 2), [0, 0, 1, 0, 2]);
  assert.deepEqual(pile([], 2), []);
});

test("no two points on a row are nearer than the gap; one exactly at the gap fits", () => {
  assert.deepEqual(pile([1, 2, 3], 2), [0, 1, 0]);
  const values = Array.from({ length: 200 }, (_, i) => (i * 37) % 60), gap = 1.7;
  const rows = pile(values, gap);
  values.forEach((a, i) => values.forEach((b, j) => i < j && rows[i] === rows[j] && assert.ok(Math.abs(a - b) >= gap - 1e-9)));
});
