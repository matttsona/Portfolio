// What the demos show: figures on a grid, who sees whom, and the problems given to the prover.
// Pure (tests/unit/lesson-logica-del-primo-ordine.test.ts).
import kangaroo from "./data/kangaroo.json" with { type: "json" };
import { read } from "./formula.ts";
import { ancestors, apart, type Clause, keyOf, type Known, type Line, type Literal, type Order, prove, resolve, tidy, unify } from "./model.ts";

export type Shape = "circle" | "square" | "triangle";
export interface Figure {
  name: string;
  shape: Shape;
}

/** The grid: four rows of four squares, numbered from 0; each figure stands on one. */
export const SIDE = 4;
export const FIGURES: Figure[] = [{ name: "a", shape: "square" }, { name: "b", shape: "circle" }, { name: "c", shape: "triangle" }, { name: "d", shape: "square" }, { name: "e", shape: "circle" }];
export const START = [5, 6, 0, 11, 9];
export interface Placed extends Figure {
  row: number;
  column: number;
}
export const placed = (cells: readonly number[]): Placed[] => FIGURES.map((figure, i) => ({ ...figure, row: Math.floor(cells[i] / SIDE), column: cells[i] % SIDE }));
export const isRightOf = (one: Placed, other: Placed) => one.column > other.column;

/** What a sentence comes to: the figures that show it false, or the ones it is about when true. */
export interface Verdict {
  holds: boolean;
  /** Names of figures: one that breaks it, or the pair that does. */
  because: string[];
}
const of = (figures: readonly Placed[], shape: Shape) => figures.filter((one) => one.shape === shape);
export const SENTENCES = {
  /** Every square has a circle to its right. */
  every(figures: readonly Placed[]): Verdict {
    const alone = of(figures, "square").find((square) => !of(figures, "circle").some((circle) => isRightOf(circle, square)));
    return { holds: !alone, because: alone ? [alone.name] : [] };
  },
  /** There is a triangle to the right of all the circles. (There is only one.) */
  some(figures: readonly Placed[]): Verdict {
    const [triangle] = of(figures, "triangle"), circle = of(figures, "circle").find((one) => !isRightOf(triangle, one));
    return { holds: !circle, because: circle ? [triangle.name, circle.name] : [triangle.name] };
  },
  /** No square is in the same row as a circle. */
  none(figures: readonly Placed[]): Verdict {
    for (const square of of(figures, "square")) for (const circle of of(figures, "circle")) if (square.row === circle.row) return { holds: false, because: [square.name, circle.name] };
    return { holds: true, because: [] };
  },
};
export type Sentence = keyof typeof SENTENCES;

/** "For all" or "there is", with "if… then" or "and": four formulas on circles and filled figures. */
export const FEW: Figure[] = [{ name: "a", shape: "circle" }, { name: "b", shape: "circle" }, { name: "c", shape: "square" }, { name: "d", shape: "triangle" }];
export type Quantifier = "all" | "some";
export type Joint = "if" | "and";
export const valueOf = (joint: Joint, circle: boolean, full: boolean) => (joint === "if" ? !circle || full : circle && full);
/** `full`: is each figure filled? The value for each of them, and the formula's. */
export function judged(quantifier: Quantifier, joint: Joint, full: readonly boolean[]): { each: boolean[]; whole: boolean } {
  const each = FEW.map(({ shape }, i) => valueOf(joint, shape === "circle", full[i]));
  return { each, whole: quantifier === "all" ? each.every(Boolean) : each.some(Boolean) };
}

/** Who sees whom: a row for whoever sees, a column for whoever is seen. */
export const PEOPLE = ["a", "b", "c", "d"];
export const seesAt = (sees: readonly boolean[], who: number, whom: number) => sees[who * PEOPLE.length + whom];
/** Everyone sees somebody: a full square in each row. */
export const seers = (sees: readonly boolean[]) => PEOPLE.map((_, who) => PEOPLE.some((_, whom) => seesAt(sees, who, whom)));
/** Somebody is seen by all: a column all full. */
export const seen = (sees: readonly boolean[]) => PEOPLE.map((_, whom) => PEOPLE.every((_, who) => seesAt(sees, who, whom)));

/** The three formulas taken to clauses. */
export const FORMULAS = {
  square: read("∀x (Square(x) → ∃y (Circle(y) ∧ RightOf(y, x)))"),
  none: read("¬∃x Filled(x)"),
  if: read("∀x Filled(x) → ∃x Circle(x)"),
};
export type FormulaName = keyof typeof FORMULAS;

/** A clause from the way it is written. */
export function clauseOf(text: string): Clause {
  return text.split("∨").map((part): Literal => {
    const formula = read(part);
    if (formula.sign === "atom") return { not: false, atom: formula.atom };
    if (formula.sign === "¬" && formula.of.sign === "atom") return { not: true, atom: formula.of.atom };
    throw new Error(`Not a literal: ${part}`);
  });
}
const FIGURES_HERE = "Circle(x) ∨ Square(x) ∨ Triangle(x)", CIRCLES = "¬Circle(x) ∨ Filled(x)", TRIANGLES = "¬Triangle(x) ∨ Filled(x)";
const SQUARES = ["¬Square(x) ∨ Circle(f(x))", "¬Square(x) ∨ RightOf(f(x), x)"], NONE = "¬Filled(x)";
/** What the prover is given: the premises, then the conclusion denied. */
export const PROBLEMS = {
  socrates: ["¬Man(x) ∨ Mortal(x)", "Man(socrates)", "¬Mortal(socrates)"].map(clauseOf),
  filled: [FIGURES_HERE, CIRCLES, TRIANGLES, ...SQUARES, NONE].map(clauseOf),
  kangaroo: [...kangaroo.clauses, ...kangaroo.denied].map(clauseOf),
  /** The same without "every triangle is filled": it no longer follows, and the search ends. */
  lacking: [FIGURES_HERE, CIRCLES, ...SQUARES, NONE].map(clauseOf),
  /** Each has one to its right, and to the right of the right is still right: is anybody to the right of itself? The search never ends. */
  row: ["RightOf(f(x), x)", "¬RightOf(x, y) ∨ ¬RightOf(y, z) ∨ RightOf(x, z)", "¬RightOf(x, x)"].map(clauseOf),
};
export type Problem = keyof typeof PROBLEMS;

/** A search run to its end, or to the limit. */
export function search(problem: Problem, order: Order, most?: number): { lines: Line[]; rounds: number; waiting: number[]; proof: Set<number> | null } {
  const lines: Line[] = [], waiting: number[] = [];
  for (const step of prove(PROBLEMS[problem], order, most)) {
    lines.push(...step.made);
    waiting.push(step.waiting);
  }
  const empty = lines.findIndex(({ clause }) => !clause.length);
  return { lines, rounds: waiting.length - 1, waiting, proof: empty < 0 ? null : ancestors(lines, empty) };
}

/** What two lines of the reader's proof give that is not there yet; null if nothing in them clashes. */
export function given(lines: readonly Line[], first: number, second: number): { clause: Clause; old: number } | null {
  const made = resolve(lines[first].clause, lines[second].clause), known = lines.map(({ clause }) => keyOf(clause));
  if (!made.length) return null;
  const clause = made.find((one) => !known.includes(keyOf(one))) ?? made[0];
  return { clause, old: known.indexOf(keyOf(clause)) };
}
/** The reader's proof: the pairs chosen, one after the other ("0-5 1-6"). */
export function played(problem: Problem, pairs: string): Line[] {
  const lines: Line[] = PROBLEMS[problem].map((clause) => ({ clause, from: [] }));
  for (const pair of pairs.split(" ").filter(Boolean)) {
    const [first, second] = pair.split("-").map(Number), made = given(lines, first, second);
    if (made && made.old < 0) lines.push({ clause: made.clause, from: [first, second] });
  }
  return lines;
}
/** The two literals that clash, with what makes them match: x₁ is the x of the second clause. */
export function clash(one: Clause, other: Clause, made: Clause): { left: Literal; right: Literal; known: Known } | null {
  const second = apart(other);
  for (const left of one) for (const right of second) {
    const known = left.not === right.not ? null : unify(left.atom, right.atom);
    if (known && keyOf(tidy([...one.filter((literal) => literal !== left), ...second.filter((literal) => literal !== right)], known)) === keyOf(made)) return { left, right, known };
  }
  return null;
}
