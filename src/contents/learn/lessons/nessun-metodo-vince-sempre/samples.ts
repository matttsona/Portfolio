// What the lesson works on: eight invented mushrooms, four drawn sets of points, and stripes to turn. Every draw starts
// from a seed. Pure.
import { bayes, common, logistic, type Method, nearest, opposite, type Row, right, threshold, tree, validate } from "./methods.ts";

/** Numbers from 0 to 1, always the same from the same seed. */
export function random(seed: number): () => number {
  let ticket = (seed * 48271) % 2147483647;
  return () => (ticket = (ticket * 48271) % 2147483647) / 2147483647;
}
const bell = (draw: () => number) => Math.sqrt(-2 * Math.log(1 - draw())) * Math.cos(2 * Math.PI * draw());

/** Spots on the cap, a ring on the stem, a pointed cap: 1 if the mushroom has the sign. */
export type Kind = readonly [spots: number, ring: number, point: number];
/** The five known kinds: 0 good, 1 poisonous. */
export const KNOWN: { kind: Kind; poison: number }[] = [
  { kind: [1, 0, 0], poison: 0 },
  { kind: [0, 1, 0], poison: 0 },
  { kind: [0, 0, 1], poison: 0 },
  { kind: [1, 0, 1], poison: 1 },
  { kind: [0, 1, 1], poison: 1 },
];
export const UNSEEN: Kind[] = [[0, 0, 0], [1, 1, 0], [1, 1, 1]];

/** Kinds one sign apart: twelve pairs, like the edges of a cube. In a world, how many have the same label on both ends. */
export function alike(world: readonly number[]): number {
  const all = [...KNOWN, ...UNSEEN.map((kind, i) => ({ kind, poison: world[i] }))];
  const apart = (a: Kind, b: Kind) => a.filter((sign, i) => sign !== b[i]).length;
  return all.reduce((total, a, i) => total + all.slice(i + 1).filter((b) => apart(a.kind, b.kind) === 1 && a.poison === b.poison).length, 0);
}
/** The labels of the three unseen kinds, in every way they could be: first the worlds where kinds that are alike agree most. */
export const WORLDS = Array.from({ length: 8 }, (_, i) => [i >> 2, (i >> 1) & 1, i & 1]).sort((a, b) => alike(b) - alike(a));
export const hits = (answers: readonly number[], world: readonly number[]) => answers.filter((answer, i) => answer === world[i]).length;

export type MethodName = "near" | "cut" | "common" | "opposite";
export const FOUR: Record<MethodName, Method> = { near: nearest(1), cut: threshold, common, opposite: opposite(nearest(1)) };
export const NAMES = Object.keys(FOUR) as MethodName[];
/** What each method answers on the three unseen kinds. The threshold is on how many signs a mushroom has. */
export const ANSWERS = Object.fromEntries(NAMES.map((name) => {
  const see = (kind: Kind): Row => (name === "cut" ? [kind[0] + kind[1] + kind[2]] : kind);
  const rule = FOUR[name](KNOWN.map(({ kind }) => see(kind)), KNOWN.map(({ poison }) => poison));
  return [name, UNSEEN.map((kind) => rule(see(kind)))];
})) as Record<MethodName, number[]>;

/** How probable each world is, when each pair that agrees makes it `times` as probable. */
export function weigh(times: number): number[] {
  const weights = WORLDS.map((world) => times ** alike(world)), all = weights.reduce((a, b) => a + b, 0);
  return weights.map((weight) => weight / all);
}
/** How many of the three a method gets right on average, with those probabilities. */
export const expected = (answers: readonly number[], shares: readonly number[]) => WORLDS.reduce((total, world, i) => total + shares[i] * hits(answers, world), 0);

export interface Sample {
  rows: Row[];
  labels: number[];
}
export type Shape = "border" | "cloud" | "spirals" | "stripes";
export const SHAPES: Shape[] = ["border", "cloud", "spirals", "stripes"];
/** One point of a drawn set, in the square from 0 to 10. */
function place(shape: Shape, draw: () => number): { row: Row; label: number } {
  if (shape === "border" || shape === "stripes") {
    const x = 10 * draw(), y = 10 * draw();
    return { row: [x, y], label: Number(shape === "border" ? y > 0.8 * x + 1 : Math.floor(x / 2) % 2 === 0) };
  }
  const label = Number(draw() < 0.5);
  if (shape === "spirals") {
    const out = Math.sqrt(draw()), far = 0.5 + 4.2 * out, turn = 3 * Math.PI * out + label * Math.PI;
    return { row: [5 + far * Math.cos(turn) + 0.2 * bell(draw), 5 + far * Math.sin(turn) + 0.2 * bell(draw)], label };
  }
  const wide = label ? 0.7 : 2.2, row = [5 + wide * bell(draw), 5 + wide * bell(draw)];
  // Outside the square it is drawn again.
  return row.every((value) => value >= 0 && value <= 10) ? { row, label } : place(shape, draw);
}
export function drawn(shape: Shape, count: number, seed: number): Sample {
  const draw = random(seed), points = Array.from({ length: count }, () => place(shape, draw));
  return { rows: points.map(({ row }) => row), labels: points.map(({ label }) => label) };
}

export type RealName = "logistic" | "bayes" | "near" | "tree";
export const REAL: Record<RealName, Method> = { logistic, bayes, near: nearest(5), tree };
export const REAL_NAMES = Object.keys(REAL) as RealName[];
export const POINTS = 200, NEW = 2000;
/** The draws on show: the ones nearest to the mean of the first thirty. */
export const SEED = 12, TURN_SEED = 22;
/** The four methods on one drawn set: right on new points of the same kind, and in cross-validation on the 200 alone. */
export function contest(shape: Shape, seed: number): Record<RealName, { fresh: number; tried: number }> {
  const { rows, labels } = drawn(shape, POINTS, seed), fresh = drawn(shape, NEW, seed + 1000);
  return Object.fromEntries(REAL_NAMES.map((name) => [name, { fresh: right(REAL[name](rows, labels), fresh.rows, fresh.labels), tried: validate(REAL[name], rows, labels) }])) as Record<RealName, { fresh: number; tried: number }>;
}
export const winner = (scores: Record<RealName, { fresh: number; tried: number }>, by: "fresh" | "tried") => REAL_NAMES.reduce((best, name) => (scores[name][by] > scores[best][by] ? name : best));

/** Stripes two wide in a disc of radius 5, turned about its centre: the points keep their distances. */
export function turned(count: number, seed: number, degrees: number): Sample {
  const draw = random(seed), angle = (degrees * Math.PI) / 180, [c, s] = [Math.cos(angle), Math.sin(angle)];
  const flat = Array.from({ length: count }, () => {
    const far = 5 * Math.sqrt(draw()), way = 2 * Math.PI * draw();
    return [far * Math.cos(way), far * Math.sin(way)];
  });
  return { rows: flat.map(([x, y]) => [c * x - s * y, s * x + c * y]), labels: flat.map(([x]) => Number(Math.floor((x + 5) / 2) % 2 === 0)) };
}
export function turn(degrees: number, seed: number): { tree: number; near: number } {
  const { rows, labels } = turned(POINTS, seed, degrees), fresh = turned(NEW, seed + 1000, degrees);
  const score = (method: Method) => right(method(rows, labels), fresh.rows, fresh.labels);
  return { tree: score(tree), near: score(nearest(5)) };
}
