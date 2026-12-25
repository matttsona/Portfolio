// What the demos show: the island, the switches, Wason's cards, four arguments, and formulas drawn by chance.
// Pure (tests/unit/lesson-logica.test.ts).
import cards from "./data/cards.json" with { type: "json" };
import { type Formula, read, type Row, rows, value } from "./formula.ts";
import { solve, type Step } from "./model.ts";

/** Who tells the truth on the island, and what each one says of the others. */
export type Island = { a: boolean; b: boolean; c: boolean };
export const SAYS = {
  a: ({ b, c }: Island) => !b && !c,
  b: ({ a }: Island) => !a,
  c: ({ a, b }: Island) => !a || !b,
};
export type Islander = keyof typeof SAYS;
export const ISLANDERS = Object.keys(SAYS) as Islander[];
/** A sentence fits when it is true and said by who tells the truth, or false and said by a liar. */
export const fits = (who: Islander, island: Island) => SAYS[who](island) === island[who];
export const CASES: Island[] = rows(["a", "b", "c"]) as unknown as Island[];

/** Two switches and a lamp: when it is lit. "one" is the light of a staircase. */
export const LAMPS = {
  and: (p: boolean, q: boolean) => p && q,
  or: (p: boolean, q: boolean) => p || q,
  one: (p: boolean, q: boolean) => p !== q,
};
export type Lamp = keyof typeof LAMPS;

/** The four cards by what is seen of them: P, not P, Q, not Q. Only the back that can break "if P then Q" matters. */
export const CARDS = ["p", "notP", "q", "notQ"] as const;
export type Card = (typeof CARDS)[number];
/** Turned over, may this card show the rule to be false? With each of the two things that may be behind it. */
export function backs(card: Card): { hidden: boolean; holds: boolean }[] {
  const front = !card.startsWith("not"), isP = card.toLowerCase().endsWith("p");
  return [true, false].map((hidden) => ({ hidden, holds: isP ? !front || hidden : !hidden || front }));
}
export const needed = (card: Card) => backs(card).some(({ holds }) => !holds);
export const STUDY = cards;
/** How many people picked exactly these cards, or null: the paper puts them among the "others". */
export function picked(chosen: readonly string[]): number | null {
  return STUDY.picked.find(({ cards }) => cards.length === chosen.length && cards.every((card) => chosen.includes(card)))?.people ?? null;
}

/** Four arguments: the first premise is always "if P then Q". */
export const ARGUMENTS = {
  ponens: ["P", "Q"],
  tollens: ["¬Q", "¬P"],
  consequent: ["Q", "P"],
  antecedent: ["¬P", "¬Q"],
};
export type Argument = keyof typeof ARGUMENTS;
export interface Line {
  row: Row;
  /** The two premises, then the conclusion. */
  rule: boolean;
  premise: boolean;
  conclusion: boolean;
}
export function linesOf(argument: Argument): Line[] {
  const [premise, conclusion] = ARGUMENTS[argument].map((text) => read(text)!), rule = read("P→Q")!;
  return rows(["P", "Q"]).map((row) => ({ row, rule: value(rule, row), premise: value(premise, row), conclusion: value(conclusion, row) }));
}
/** The conclusion is true in every row where the premises are. */
export function follows(premises: readonly Formula[], conclusion: Formula, letters: readonly string[]): boolean {
  return rows(letters).every((row) => !premises.every((premise) => value(premise, row)) || value(conclusion, row));
}
export const holds = (argument: Argument) => linesOf(argument).every(({ rule, premise, conclusion }) => !rule || !premise || conclusion);

/** Is this step the end of a road? A solution, or a clause that can no longer be true. */
export const endOf = ({ left }: Step): "found" | "dead" | null => (!left.length ? "found" : left.some((clause) => !clause.length) ? "dead" : null);

/** Random numbers from 0 to 1, always the same for a seed (mulberry32). */
function random(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
/** Clauses drawn as Mitchell, Selman and Levesque did in 1992: three different letters each, every one negated or not by a coin. */
export function draw(letters: number, clauses: number, which: number): number[][] {
  const next = random(letters * 10_000_000 + clauses * 10_000 + which);
  return Array.from({ length: clauses }, () => {
    const clause: number[] = [];
    while (clause.length < 3) {
      const letter = 1 + Math.floor(next() * letters);
      if (!clause.some((other) => Math.abs(other) === letter)) clause.push(next() < 0.5 ? letter : -letter);
    }
    return clause;
  });
}
/** The lesson's solver, run to the end: is there a solution, and how many roads did it try? */
export function outcome(clauses: number[][]): { found: boolean; roads: number } {
  let roads = 0;
  const run = solve(clauses);
  for (let step = run.next(); ; step = run.next()) {
    if (step.done) return { found: step.value !== null, roads };
    if (endOf(step.value)) roads++;
  }
}

/** The formulas drawn for each number of letters and each number of clauses per letter (data/random.json). */
export const DRAWN = 500;
export const SIZES = [10, 20, 40];
/** Clauses per letter, in fifths: from 1 to 8. */
export const RATIOS = Array.from({ length: 36 }, (_, i) => 1 + i / 5);
export function point(letters: number, ratio: number, drawn = DRAWN): { satisfied: number; roads: number } {
  const all = Array.from({ length: drawn }, (_, i) => outcome(draw(letters, Math.round(letters * ratio), i)));
  const roads = all.map(({ roads }) => roads).sort((a, b) => a - b);
  // (The upper of the two in the middle, so that it is one of the counts.)
  return { satisfied: all.filter(({ found }) => found).length, roads: roads[drawn / 2] };
}
