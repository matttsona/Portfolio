// The whole chain on the whole list: the gaps filled, the words turned into numbers, the scale, then a model that says
// who survived. Every number it needs is learnt on the 1000 passengers of the draw. Its results are in
// data/results.json, which the last demo shows (tests/unit/lesson-preparare-i-dati.test.ts works some out again). Pure.
import { grown, predict } from "../../../../scripts/learn/kit/trees/tree.ts";
import { shuffled } from "../../../../scripts/learn/kit/trees/passengers.ts";
import { median, SCALES } from "./model.ts";
import { ALL, groupOf, known, type Passenger } from "./passengers.ts";
import type { Gaps, Method, Scale, Words } from "./results.ts";

export const LEARNING = 1000;
export const NEIGHBOURS = 15;
export const DEPTH = 4;

/** Where the numbers are learnt: on the 1000 (right), on everybody, or on everybody and on the answer too. */
export type From = "training" | "everybody" | "answer";
export interface Recipe {
  gaps: Gaps;
  words: Words;
  scale: Scale;
}

const PORTS = ["S", "C", "Q"] as const;
/** The rows as numbers: the learning ones and the others, prepared with the same numbers. */
export function prepare(training: readonly Passenger[], rest: readonly Passenger[], { gaps, words, scale }: Recipe, from: From = "training"): [number[][], number[][]] {
  const seen = from === "training" ? training : [...training, ...rest];
  const middle = median(known(seen)), fare = median(seen.flatMap(({ fare }) => fare ?? []));
  const alike = (person: Passenger) => (from === "answer" ? `${person.class}${person.survived}` : groupOf(person));
  const groups = new Map([...new Set(seen.map(alike))].map((group) => [group, median(known(seen.filter((person) => alike(person) === group)))]));
  const row = (person: Passenger): number[] => {
    const port = person.port ?? "S";
    return [
      person.class, person.age ?? (gaps === "group" ? groups.get(alike(person)) ?? middle : middle), person.siblings, person.parents, person.fare ?? fare,
      ...(words === "out" ? [] : [person.woman]),
      ...(words === "order" ? [1 + PORTS.indexOf(port)] : words === "hot" ? PORTS.map((other) => Number(other === port)) : []),
      ...(gaps === "flag" ? [Number(person.age === null)] : []),
    ];
  };
  const [first, second] = [training.map(row), rest.map(row)];
  if (scale === "none") return [first, second];
  const all = from === "training" ? first : [...first, ...second];
  const learnt = all[0].map((_, k) => SCALES[scale](all.map((row) => row[k])));
  const put = (row: number[]) => row.map((value, k) => (value - learnt[k].from) / learnt[k].by);
  return [first.map(put), second.map(put)];
}

/** The errors on the 309 left out, for a draw. */
export function errorsOf(draw: number, method: Method, recipe: Recipe, from?: From, neighbours = NEIGHBOURS): number {
  const people = shuffled(ALL, draw), training = people.slice(0, LEARNING), rest = people.slice(LEARNING);
  const [rows, others] = prepare(training, rest, recipe, from);
  if (method === "tree") {
    const root = grown(rows.map((x, i) => ({ x, y: training[i].survived })), DEPTH);
    return others.filter((x, i) => predict(root, x) !== rest[i].survived).length;
  }
  return others.filter((x, i) => {
    const far = rows.map((row, j) => {
      let sum = 0;
      for (let k = 0; k < x.length; k++) sum += (x[k] - row[k]) ** 2;
      return { sum, j };
    });
    // (At the same distance, the one that comes first in the list.)
    const votes = far.sort((a, b) => a.sum - b.sum || a.j - b.j).slice(0, neighbours).filter(({ j }) => training[j].survived).length;
    return Number(2 * votes > neighbours) !== rest[i].survived;
  }).length;
}
