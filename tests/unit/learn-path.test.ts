import assert from "node:assert/strict";
import { test } from "node:test";
import { bend, stretch, wayOf } from "../../src/scripts/learn/path/road.ts";

// The road of the course's path (scripts/learn/path/road.ts): where it goes between two stops.

const numbers = (d: string) => d.match(/-?\d+(\.\d+)?/g)!.map(Number);

test("the rows go right and left in turn", () => assert.deepEqual([0, 1, 2, 3].map(wayOf), [1, -1, 1, -1]));

test("two lessons of a row: a straight line; from the gate down to the first lesson too", () => {
  assert.equal(stretch({ x: 90, y: 60, row: 0 }, { x: 300, y: 60, row: 0 }, 90), "M90 60L300 60");
  assert.equal(stretch({ x: 90, y: 30, row: 0, above: 0 }, { x: 90, y: 150, row: 0 }, 90), "M90 30L90 150");
});

test("from a row to the next it turns on the side it was going to, and never goes farther", () => {
  const right = numbers(stretch({ x: 300, y: 60, row: 0 }, { x: 300, y: 240, row: 1 }, 90)), left = numbers(stretch({ x: 90, y: 240, row: 1 }, { x: 90, y: 420, row: 2 }, 90));
  const across = (all: number[]) => all.filter((_, i) => i % 2 === 0);
  assert.deepEqual([Math.min(...across(right)), Math.max(...across(right))], [300, 390]);
  assert.deepEqual([Math.min(...across(left)), Math.max(...across(left))], [0, 90]);
  assert.deepEqual(right.slice(-2), [300, 240]);
});

test("to the next course it goes over the gate, and comes down on it", () => {
  const d = stretch({ x: 510, y: 60, row: 0 }, { x: 90, y: 300, row: 0, above: 210 }, 90), all = numbers(d);
  assert.deepEqual(all.slice(0, 2), [510, 60]);
  assert.deepEqual(all.slice(-2), [90, 300]);
  assert.ok(d.includes("Q600 60") && d.includes("Q600 210") && d.includes("Q90 210"), d);
});

test("a bend is no rounder than its stretches allow, and a point twice is one", () => {
  assert.equal(bend([{ x: 0, y: 0 }, { x: 0, y: 0 }, { x: 12, y: 0 }, { x: 12, y: 300 }]), "M0 0L0 0Q12 0 12 12L12 300");
  assert.ok(!bend([{ x: 0, y: 0 }, { x: 90, y: 0 }, { x: 90, y: 1 }, { x: 0, y: 1 }]).includes("NaN"));
});
